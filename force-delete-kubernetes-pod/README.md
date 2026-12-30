# Force deleting a stuck Kubernetes pod

Companion to [Force Delete a Stuck Kubernetes Pod: When It's Safe](https://devsaas.dev/blog/force-delete-kubernetes-pod).

`kubectl delete pod --force --grace-period=0` removes the pod from the API server immediately. It does not stop the container. If the kubelet that owns that pod is still alive, the container keeps running with no pod object pointing at it, and for a StatefulSet with a volume that is how you get two processes writing to the same disk.

This example gives you the two cases side by side and a script that reads the live objects and tells you which one you are looking at.

## The decision, in order

1. **Is the node really gone?** If the node's `Ready` condition is `True`, the kubelet is alive and the pod is not orphaned. Force deleting will not fix it, and it can leave the container running.
2. **Does the pod own a volume?** A `ReadWriteOnce` PVC can only be mounted by one node at a time. Forcing the delete while the old node still holds the mount gives you a pod that cannot start, or two writers.
3. **Is it a StatefulSet pod?** Identity and storage are tied to the pod name, so a forced delete removes the object the controller is tracking.
4. **Is the pod actually in `Terminating`?** If it is not, a force delete is the wrong tool. Something else is broken.

Only when the node is gone, the pod is stateless and it is stuck in `Terminating` is the force delete the cheap correct answer.

## The script

```bash
./safe-check.sh <pod-name> [namespace]
```

It reads the pod, its owner and its node, then prints a verdict with the reasons:

```
pod:            default/web-abc123
node:           kind-worker (Ready=False)
owner:          ReplicaSet/web-5d4f
pvc volumes:    0
terminating:    yes

VERDICT: SAFE TO FORCE DELETE
reason:  node is not Ready, pod is stateless, no PVC
command: kubectl delete pod web-abc123 -n default --force --grace-period=0
```

Needs `kubectl` and `jq`. Read-only: it never deletes anything, it prints the command for you to run.

## Reproduce both cases with kind

```bash
kind create cluster --config kind-config.yaml
kubectl apply -f deployment.yaml     # stateless, owned by a ReplicaSet
kubectl apply -f statefulset.yaml    # StatefulSet with a 1Gi PVC per replica

kubectl get pods -o wide             # note which pods landed on kind-worker
docker stop kind-worker              # the node goes NotReady, its pods stay put

./safe-check.sh <a web pod>          # SAFE TO FORCE DELETE
./safe-check.sh <a db pod>           # DO NOT FORCE DELETE
```

`docker stop kind-worker` is the cheapest way to produce the state. `kubectl delete node kind-worker` after that is the alternative to forcing the pods: once the Node object is gone, the controller recreates the pods on a healthy node and you never force delete anything.

## What to do instead of forcing

- **Node alive, pod stuck:** find the finalizer or the volume detach that is blocking it (`kubectl get pod -o yaml`, then `kubectl describe pvc`). Restarting the kubelet is often enough.
- **Node dead for good:** delete the Node object. That is the supported path, and it lets the controllers do their job.
- **StatefulSet with a volume:** confirm the old container is gone before anything else. If the machine is unreachable, detach the volume at the storage layer, then delete the pod normally.

## Verified

`safe-check.sh` was run against a stubbed `kubectl` returning the same JSON shapes for three cases: orphaned stateless pod (`SAFE TO FORCE DELETE`), StatefulSet pod with a bound PVC (`DO NOT FORCE DELETE`, volume and identity reasons), and a stateless pod on a healthy node (`DO NOT FORCE DELETE`, node-is-alive reason). The manifests parse as YAML but were not applied to a cluster in the environment this example was written in, because `kind` and Docker were not available there.
