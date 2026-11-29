/** Resolves URL search for links in the workflow stepper and context capsule. */
export type WorkflowLinkContext = {
  /** Currently active project, propagated via URL search across all routes. */
  projectId: string | undefined
  domainId: string | undefined
  iterationId: string | undefined
  /** Which task's proposed operations are being reviewed (unique per task). */
  taskId: string | undefined
}

export function resolveWorkflowContext(search: {
  projectId?: string
  domainId?: string
  iterationId?: string
  taskId?: string
}): WorkflowLinkContext {
  return {
    projectId: search.projectId,
    domainId: search.domainId,
    iterationId: search.iterationId,
    taskId: search.taskId,
  }
}
