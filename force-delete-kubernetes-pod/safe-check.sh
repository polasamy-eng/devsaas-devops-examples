#!/usr/bin/env bash
# Decides whether "kubectl delete pod --force --grace-period=0" is safe for one pod.
#
#   ./safe-check.sh <pod-name> [namespace]
#
# Prints one verdict line and the reasons behind it. Exits 0 when it has a verdict,
# 2 when it cannot read the pod.
set -uo pipefail

POD="${1:-}"
NS="${2:-default}"

if [ -z "$POD" ]; then
  echo "usage: $0 <pod-name> [namespace]" >&2
  exit 2
fi

if ! command -v kubectl >/dev/null 2>&1; then
  echo "kubectl not found in PATH" >&2
  exit 2
fi

POD_JSON="$(kubectl get pod "$POD" -n "$NS" -o json 2>/dev/null)"
if [ -z "$POD_JSON" ]; then
  echo "cannot read pod $NS/$POD" >&2
  exit 2
fi

NODE="$(printf '%s' "$POD_JSON" | jq -r '.spec.nodeName // ""')"
OWNER_KIND="$(printf '%s' "$POD_JSON" | jq -r '.metadata.ownerReferences[0].kind // "none"')"
OWNER_NAME="$(printf '%s' "$POD_JSON" | jq -r '.metadata.ownerReferences[0].name // "none"')"
PVC_COUNT="$(printf '%s' "$POD_JSON" | jq -r '[.spec.volumes[]? | select(.persistentVolumeClaim != null)] | length')"
TERMINATING="$(printf '%s' "$POD_JSON" | jq -r 'if .metadata.deletionTimestamp then "yes" else "no" end')"

NODE_READY="unknown"
if [ -n "$NODE" ]; then
  NODE_READY="$(kubectl get node "$NODE" -o json 2>/dev/null | jq -r '[.status.conditions[]? | select(.type=="Ready")][0].status // "unknown"')"
fi

echo "pod:            $NS/$POD"
echo "node:           ${NODE:-<unscheduled>} (Ready=${NODE_READY})"
echo "owner:          ${OWNER_KIND}/${OWNER_NAME}"
echo "pvc volumes:    $PVC_COUNT"
echo "terminating:    $TERMINATING"

blocked=""
instead=""

if [ "$PVC_COUNT" -gt 0 ]; then
  blocked="${blocked}PVC attached (the volume can only be mounted by one node at a time, so a forced delete risks two writers); "
  instead="${instead}wait for the volume to detach, or delete the Node object once the machine is really gone; "
fi

if [ "$OWNER_KIND" = "StatefulSet" ]; then
  blocked="${blocked}StatefulSet pod (identity and volume are tied to the pod name); "
fi

if [ "$NODE_READY" = "True" ]; then
  blocked="${blocked}node is Ready, so the pod is not orphaned; "
  instead="${instead}find what is blocking termination: finalizers on the pod, a stuck volume detach, or the container runtime on that node; "
fi

if [ "$NODE_READY" = "False" ] || [ "$NODE_READY" = "Unknown" ] || [ -z "$NODE" ]; then
  : # node is gone or unreachable, which is the only case where forcing is on the table
elif [ "$NODE_READY" != "True" ]; then
  blocked="${blocked}node state is $NODE_READY, which is not enough to call it orphaned; "
fi

if [ -z "$blocked" ] && [ "$NODE_READY" = "True" ]; then
  blocked="node is Ready, so the pod is not orphaned; "
  instead="find what is blocking termination before deleting anything; "
fi

echo
if [ -n "$blocked" ]; then
  echo "VERDICT: DO NOT FORCE DELETE"
  echo "reason:  ${blocked%; }"
  echo "instead: ${instead%; }"
else
  echo "VERDICT: SAFE TO FORCE DELETE"
  echo "reason:  node is not Ready, pod is stateless, no PVC"
  echo "command: kubectl delete pod $POD -n $NS --force --grace-period=0"
fi

if [ "$TERMINATING" = "no" ]; then
  echo
  echo "note: this pod is not in Terminating. A force delete is for pods that will not go away,"
  echo "      not for pods that are simply broken. Check the container state first."
fi
