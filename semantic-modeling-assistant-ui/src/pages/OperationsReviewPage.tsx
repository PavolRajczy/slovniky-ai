import { Link, getRouteApi, useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { WorkflowContextCapsule } from '@/components/workflow'
import { ApiError } from '@/api/client'
import { PageBackLink } from '@/components/PageBackLink'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { getProject } from '@/api/projects'
import { saveOfnSaveFeedback } from '@/utils/ofnSaveFeedback'
import { saveDataspecerSyncFeedback } from '@/utils/dataspecerSyncFeedback'
import { saveApplySuccessFeedback } from '@/utils/applySuccessFeedback'
import {
  applyIteration,
  buildDiffSummary,
  getIterationOperations,
  regenerateOperation,
} from '@/api/operations'
import { getProjectOntology } from '@/api/ontology'
import { listTaskPatterns } from '@/api/patterns'
import { listTasks } from '@/api/tasks'
import { addProjectGuidance } from '@/api/guidance'
import type { OntologyOperationModel } from '@/api/types'
import {
  buildOperationFieldChanges,
  type OperationFieldChange,
} from '@/utils/operationUpdateDiff'
import { classLabel, findMissingClasses } from '@/utils/operationDependencies'
import {
  clearReviewDraft,
  loadReviewDraft,
  saveReviewDraft,
} from '@/utils/reviewDraftStorage'
import { saveAppliedReviewSummary } from '@/utils/appliedReviewStorage'
import { recordOperationDecisions } from '@/api/activity'
import { ActivitySummary } from '@/components/ActivitySummary'
import type { OperationDecisionModel } from '@/api/types'

const operationsRouteApi = getRouteApi('/operations')

const targetStyles: Record<OntologyOperationModel['target_type'], string> = {
  class: 'bg-sky-100 text-sky-800',
  attribute: 'bg-violet-100 text-violet-800',
  relationship: 'bg-emerald-100 text-emerald-800',
}

const operationStyles: Record<OntologyOperationModel['operation_type'], string> = {
  create: 'bg-emerald-50 text-emerald-800',
  update: 'bg-amber-50 text-amber-800',
  delete: 'bg-rose-50 text-rose-800',
}

const operationLabels: Record<OntologyOperationModel['operation_type'], string> = {
  create: 'Create',
  update: 'Update',
  delete: 'Delete',
}

const targetLabels: Record<OntologyOperationModel['target_type'], string> = {
  class: 'Class',
  attribute: 'Attribute',
  relationship: 'Relationship',
}

type ReviewState = 'pending' | 'approved' | 'rejected'
type SummaryFilter = ReviewState | 'all'

export function OperationsReviewPage() {
  const { projectId, iterationId, domainId, taskId } = operationsRouteApi.useSearch()
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const projectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: ({ signal }) => getProject(projectId!, signal),
    enabled: Boolean(projectId),
  })

  const operationsQuery = useQuery({
    queryKey: ['iteration-operations', projectId, iterationId],
    queryFn: ({ signal }) => getIterationOperations(projectId!, iterationId!, signal),
    enabled: Boolean(projectId) && Boolean(iterationId),
    retry: false,
  })

  const tasksQuery = useQuery({
    queryKey: ['iteration-tasks', projectId, iterationId],
    queryFn: ({ signal }) => listTasks(projectId!, iterationId!, signal),
    enabled: Boolean(projectId) && Boolean(iterationId) && Boolean(taskId),
  })

  const patternsQuery = useQuery({
    queryKey: ['project-patterns', projectId],
    queryFn: ({ signal }) => listTaskPatterns(projectId!, signal),
    enabled: Boolean(projectId) && Boolean(taskId),
  })

  const ontologyQuery = useQuery({
    queryKey: ['project-ontology', projectId],
    queryFn: ({ signal }) => getProjectOntology(projectId!, signal),
    enabled: Boolean(projectId),
  })

  const allOperations = useMemo(
    () => (operationsQuery.isSuccess ? operationsQuery.data?.operations ?? [] : []),
    [operationsQuery.isSuccess, operationsQuery.data],
  )
  const operations = useMemo(() => {
    if (!taskId) {
      return allOperations
    }
    const scoped = allOperations.filter((op) => op.created_from_task_id === taskId)
    return scoped.length > 0 ? scoped : allOperations
  }, [allOperations, taskId])
  const isScopedReview = Boolean(taskId)
  const hasTraceableScope = !taskId || operations.every((op) => op.created_from_task_id === taskId)

  const activeTask = useMemo(() => {
    if (!taskId || !tasksQuery.data) return null
    const tasks = [
      ...tasksQuery.data.planned_tasks,
      ...(tasksQuery.data.current_task ? [tasksQuery.data.current_task] : []),
      ...tasksQuery.data.finished_tasks,
    ]
    return tasks.find((task) => task.id === taskId) ?? null
  }, [taskId, tasksQuery.data])

  const activeTaskPattern = useMemo(() => {
    if (!activeTask) return null
    return patternsQuery.data?.patterns.find((pattern) => pattern.id === activeTask.followed_pattern_id) ?? null
  }, [activeTask, patternsQuery.data])

  const [reviewById, setReviewById] = useState<Record<string, ReviewState>>({})
  const [rejectionReasonById, setRejectionReasonById] = useState<Record<string, string>>({})
  const [justRejectedId, setJustRejectedId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [savedGuidanceIds, setSavedGuidanceIds] = useState<Record<string, string>>({})
  const [guidanceOptOutIds, setGuidanceOptOutIds] = useState<Record<string, boolean>>({})
  const [finalizeConfirmOpen, setFinalizeConfirmOpen] = useState(false)
  const [regenerateTargetId, setRegenerateTargetId] = useState<string | null>(null)
  const [regenerateNotice, setRegenerateNotice] = useState<string | null>(null)
  const [summaryFilter, setSummaryFilter] = useState<SummaryFilter>('all')
  const [draftReady, setDraftReady] = useState(false)
  const hydratedDraftKeyRef = useRef<string | null>(null)

  const operationIds = useMemo(() => new Set(operations.map((op) => op.id)), [operations])
  const draftScopeKey =
    isScopedReview && projectId && iterationId && taskId
      ? `${projectId}:${iterationId}:${taskId}`
      : null

  useEffect(() => {
    setSummaryFilter('all')
  }, [draftScopeKey])

  useEffect(() => {
    if (!draftScopeKey) {
      hydratedDraftKeyRef.current = null
      setDraftReady(false)
      return
    }
    if (hydratedDraftKeyRef.current !== draftScopeKey) {
      hydratedDraftKeyRef.current = null
      setDraftReady(false)
    }
  }, [draftScopeKey])

  useEffect(() => {
    if (!draftScopeKey || !projectId || !iterationId || !taskId) return
    if (operationsQuery.isLoading) return
    if (hydratedDraftKeyRef.current === draftScopeKey) return

    const draft = loadReviewDraft(projectId, iterationId, taskId, operationIds)
    if (draft) {
      setReviewById(draft.reviewById)
      setRejectionReasonById(draft.rejectionReasonById)
      setSavedGuidanceIds(draft.savedGuidanceIds)
    } else {
      setReviewById({})
      setRejectionReasonById({})
      setSavedGuidanceIds({})
    }

    hydratedDraftKeyRef.current = draftScopeKey
    setDraftReady(true)
  }, [
    draftScopeKey,
    projectId,
    iterationId,
    taskId,
    operationIds,
    operationsQuery.isLoading,
  ])

  useEffect(() => {
    if (!draftReady || !draftScopeKey || !projectId || !iterationId || !taskId) return

    saveReviewDraft(
      projectId,
      iterationId,
      taskId,
      { reviewById, rejectionReasonById, savedGuidanceIds },
      operationIds,
    )
  }, [
    draftReady,
    draftScopeKey,
    projectId,
    iterationId,
    taskId,
    reviewById,
    rejectionReasonById,
    savedGuidanceIds,
    operationIds,
  ])

  const reviewOf = (id: string): ReviewState => reviewById[id] ?? 'pending'
  const setReview = (id: string, next: ReviewState) =>
    setReviewById((prev) => ({ ...prev, [id]: next }))
  const acceptAll = () => {
    setReviewById((prev) => {
      const next = { ...prev }
      for (const op of operations) {
        next[op.id] = 'approved'
      }
      return next
    })
  }

  const counts = useMemo(() => {
    let approved = 0
    let pending = 0
    let rejected = 0
    for (const op of operations) {
      const state = reviewOf(op.id)
      if (state === 'approved') approved++
      else if (state === 'rejected') rejected++
      else pending++
    }
    return { approved, pending, rejected, total: operations.length }
  }, [operations, reviewById]) // eslint-disable-line react-hooks/exhaustive-deps

  const approvedOperations = useMemo(
    () => operations.filter((op) => reviewOf(op.id) === 'approved'),
    [operations, reviewById], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const filteredOperations = useMemo(() => {
    if (summaryFilter === 'all') return operations
    return operations.filter((op) => reviewOf(op.id) === summaryFilter)
  }, [operations, reviewById, summaryFilter]) // eslint-disable-line react-hooks/exhaustive-deps
  const diff = useMemo(() => buildDiffSummary(approvedOperations), [approvedOperations])

  const invalidateAll = async () => {
    if (!projectId) return
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['iteration-operations', projectId, iterationId] }),
      queryClient.invalidateQueries({ queryKey: ['iteration-tasks', projectId, iterationId] }),
      queryClient.invalidateQueries({ queryKey: ['project-iterations', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['project-guidance', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['project-activity', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['project-ontology', projectId] }),
    ])
  }

  const saveGuidanceMutation = useMutation({
    mutationFn: ({ operationId, reason }: { operationId: string; reason: string }) =>
      addProjectGuidance(projectId!, {
        content: reason,
        type: 'correction',
        source: 'correction',
      }).then((item) => ({ operationId, item })),
    onSuccess: ({ operationId, item }) => {
      setSavedGuidanceIds((prev) => ({ ...prev, [operationId]: item.id }))
      void queryClient.invalidateQueries({ queryKey: ['project-guidance', projectId] })
    },
    onError: (error: unknown) => setActionError(toErrorMessage(error)),
  })

  const forgetDecision = (operationId: string) => {
    const without = <T,>(record: Record<string, T>) => {
      const next = { ...record }
      delete next[operationId]
      return next
    }
    setReviewById(without)
    setRejectionReasonById(without)
    setSavedGuidanceIds(without)
    setGuidanceOptOutIds(without)
  }

  const regenerateMutation = useMutation({
    mutationFn: async (operationId: string) => {
      const reason = rejectionReasonById[operationId]?.trim() || null
      await saveOptedInGuidance([operationId])
      return regenerateOperation(projectId!, iterationId!, operationId, reason)
    },
    onMutate: () => {
      setActionError(null)
      setRegenerateNotice(null)
    },
    onSuccess: async (data, operationId) => {
      if (data.operations.length === 0) {
        setRegenerateNotice(
          'The assistant did not find a different change. The original change stays rejected; you can leave it out or edit the reason and try again.',
        )
        return
      }
      forgetDecision(operationId)
      setRegenerateNotice(
        `The rejected change was replaced by ${data.operations.length} new proposal${
          data.operations.length === 1 ? '' : 's'
        }. Review ${data.operations.length === 1 ? 'it' : 'them'} below.`,
      )
      await invalidateAll()
    },
    onError: (error: unknown) => setActionError(toErrorMessage(error)),
  })

  const saveOptedInGuidance = async (operationIdsToSave: string[]): Promise<Record<string, string>> => {
    const saved = { ...savedGuidanceIds }
    for (const operationId of operationIdsToSave) {
      const reason = rejectionReasonById[operationId]?.trim()
      if (!reason || saved[operationId] || guidanceOptOutIds[operationId]) continue
      const { item } = await saveGuidanceMutation.mutateAsync({ operationId, reason })
      saved[operationId] = item.id
    }
    return saved
  }

  const applyMutation = useMutation({
    mutationFn: async () => {
      const rejectedIds = operations.filter((op) => reviewOf(op.id) === 'rejected').map((op) => op.id)
      const savedGuidance = await saveOptedInGuidance(rejectedIds)
      const data = await applyIteration(projectId!, iterationId!, {
        operations: approvedOperations,
        task_ids: isScopedReview && taskId ? [taskId] : undefined,
      })
      return { ...data, savedGuidance }
    },
    onSuccess: async (data) => {
      const { savedGuidance } = data
      setActionError(null)
      setFinalizeConfirmOpen(false)
      if (data.ofn_saved && projectId && data.ofn_path && data.ofn_absolute_path) {
        saveOfnSaveFeedback({
          projectId,
          path: data.ofn_path,
          absolutePath: data.ofn_absolute_path,
          pojmyCount: data.ofn_pojmy_count ?? 0,
          overwroteExisting: Boolean(data.ofn_overwrote_existing),
          savedAt: new Date().toISOString(),
        })
      }
      if (projectId && data.dataspecer_synced != null) {
        saveDataspecerSyncFeedback({
          projectId,
          synced: data.dataspecer_synced,
          error: data.dataspecer_sync_error ?? null,
          at: new Date().toISOString(),
        })
      }
      const rejectedOperations = operations.filter(
        (op) => (reviewById[op.id] ?? 'pending') === 'rejected',
      )
      if (projectId) {
        saveApplySuccessFeedback({
          projectId,
          appliedCount: data.applied_operations_count,
          skipped: (data.skipped_operations ?? []).map((skipped) => ({
            label: skipped.label ?? skipped.uri,
            reason: skipped.reason,
          })),
          rejectedCount: rejectedOperations.length,
          taskName: activeTask?.name ?? null,
          ofnSaved: Boolean(data.ofn_saved),
          dataspecerSynced: data.dataspecer_synced ?? null,
          dataspecerError: data.dataspecer_sync_error ?? null,
          at: new Date().toISOString(),
        })
      }

      if (projectId) {
        // Persist the decisions server-side so the reasons outlive this browser.
        await recordOperationDecisions(projectId, {
          iteration_id: iterationId,
          task_id: taskId,
          task_name: activeTask?.name ?? null,
          approved: approvedOperations.map(toDecision),
          rejected: rejectedOperations.map((op) => ({
            ...toDecision(op),
            reason: rejectionReasonById[op.id]?.trim() || null,
            saved_as_guidance: Boolean(savedGuidance[op.id]),
          })),
        }).catch(() => {
          // The ontology change already succeeded; a failed audit write must not block it.
        })
      }

      if (isScopedReview && projectId && iterationId && taskId) {
        saveAppliedReviewSummary(projectId, iterationId, {
          taskId,
          taskName: activeTask?.name ?? 'Work item',
          finalizedAt: new Date().toISOString(),
          kept: approvedOperations,
          rejected: rejectedOperations.map((op) => ({
            ...op,
            rejectionReason: rejectionReasonById[op.id]?.trim() || undefined,
          })),
        })
        clearReviewDraft(projectId, iterationId, taskId)
        hydratedDraftKeyRef.current = null
        setDraftReady(false)
      }
      await invalidateAll()
      if (data.status === 'completed') {
        await navigate({
          to: '/export-result',
          search: {
            projectId,
            domainId,
            iterationId,
            taskId: undefined,
            approved: undefined,
            pending: undefined,
            rejected: undefined,
            regenerated: undefined,
            guidanceUpdated: undefined,
          },
        })
      } else {
        await navigate({
          to: '/tasks',
          search: {
            projectId,
            domainId,
            iterationId,
            taskId: undefined,
          },
        })
      }
    },
    onError: (error: unknown) => setActionError(toErrorMessage(error)),
  })

  if (!projectId || !iterationId) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          No direction selected. Prepare a direction on the{' '}
          <Link to="/tasks" search={{ projectId, domainId, iterationId, taskId }} className="font-medium underline">
            prepare changes page
          </Link>{' '}
          first.
        </div>
      </div>
    )
  }

  const tasksSearch = {
    projectId,
    domainId,
    iterationId,
    taskId,
  }

  const hasOperations = operations.length > 0
  const isPrepared = operationsQuery.data?.status === 'prepared'
  const decidedCount = counts.approved + counts.rejected
  const reviewProgressPercent =
    counts.total > 0 ? Math.round((decidedCount / counts.total) * 100) : 0
  const canFinalize = isPrepared && hasOperations && counts.pending === 0
  const finishesWithoutChanges = isScopedReview && approvedOperations.length === 0

  const handleRegenerateChange = (operationId: string) => {
    setRegenerateTargetId(null)
    regenerateMutation.mutate(operationId)
  }

  const missingClassesById = new Map(
    approvedOperations.map((op) => [
      op.id,
      findMissingClasses(op, ontologyQuery.data, approvedOperations, operations),
    ]),
  )
  const blockedKeptCount = [...missingClassesById.values()].filter((missing) => missing.length > 0).length

  const applyButtonLabel = applyMutation.isPending
    ? 'Applying…'
    : finishesWithoutChanges
      ? 'Finish work item without changes'
      : `Apply ${approvedOperations.length} kept change${approvedOperations.length === 1 ? '' : 's'}`

  const applyButtonTitle = !isPrepared
    ? 'Direction is not ready for review yet.'
    : isScopedReview && counts.pending > 0
      ? `Decide ${counts.pending} pending change${counts.pending === 1 ? '' : 's'} first.`
      : finishesWithoutChanges
        ? 'All changes were rejected. The work item is finished and the vocabulary stays unchanged.'
        : approvedOperations.length === 0
          ? 'Keep at least one change first.'
          : 'Apply the kept changes. The vocabulary is updated only after this step.'

  const handleApplyClick = () => {
    if (isScopedReview && !canFinalize) return
    if (!isScopedReview && (!isPrepared || approvedOperations.length === 0)) return
    setFinalizeConfirmOpen(true)
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageBackLink to="/tasks" search={tasksSearch} label="prepare changes" />
      <WorkflowContextCapsule projectId={projectId} domainId={domainId} iterationId={iterationId} taskId={taskId} />

      {isScopedReview ? (
        <section className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-4 text-sm text-emerald-950">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                Work item under review
              </p>
              <h3 className="mt-1 text-lg font-semibold text-slate-950">
                {activeTask?.name ?? 'Selected work item'}
              </h3>
              <p className="mt-2 text-xs font-medium text-emerald-900/90">
                Modeling pattern:{' '}
                {activeTaskPattern?.name ?? activeTask?.followed_pattern_id ?? '—'}
                {activeTaskPattern?.category ? ` (${activeTaskPattern.category})` : ''}
              </p>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-700">
                {activeTask?.specification ??
                  'This work item explains what the assistant was asked to model in this review.'}
              </p>
              {!hasTraceableScope ? (
                <p className="mt-2 text-xs text-emerald-900/80">
                  Some older operations do not include work item traceability yet, so the full prepared set is
                  shown.
                </p>
              ) : null}
              <Link
                to="/operations"
                search={{ projectId, domainId, iterationId, taskId: undefined }}
                className="mt-3 inline-flex text-xs font-semibold text-emerald-800 underline"
              >
                Review all prepared changes
              </Link>
            </div>

            <div className="w-full rounded-xl border border-emerald-200 bg-white/80 p-4 sm:w-80 lg:hidden">
              <ReviewDecisionProgress
                decidedCount={decidedCount}
                totalCount={counts.total}
                pendingCount={counts.pending}
                progressPercent={reviewProgressPercent}
              />
            </div>
          </div>
        </section>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm">
        <span className="font-medium text-slate-700">Summary:</span>
        <SummaryFilterChip
          label={`Kept ${counts.approved}`}
          active={summaryFilter === 'approved'}
          onClick={() => setSummaryFilter(summaryFilter === 'approved' ? 'all' : 'approved')}
          className="bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
          activeClassName="ring-2 ring-emerald-400 ring-offset-1"
        />
        <SummaryFilterChip
          label={`Pending ${counts.pending}`}
          active={summaryFilter === 'pending'}
          onClick={() => setSummaryFilter(summaryFilter === 'pending' ? 'all' : 'pending')}
          className="bg-slate-100 text-slate-700 hover:bg-slate-200"
          activeClassName="ring-2 ring-slate-400 ring-offset-1"
        />
        <SummaryFilterChip
          label={`Rejected ${counts.rejected}`}
          active={summaryFilter === 'rejected'}
          onClick={() => setSummaryFilter(summaryFilter === 'rejected' ? 'all' : 'rejected')}
          className="bg-rose-50 text-rose-900 hover:bg-rose-100"
          activeClassName="ring-2 ring-rose-400 ring-offset-1"
        />
        <SummaryFilterChip
          label={`Total ${counts.total}`}
          active={summaryFilter === 'all'}
          onClick={() => setSummaryFilter('all')}
          className="bg-slate-100 text-slate-700 hover:bg-slate-200"
          activeClassName="ring-2 ring-slate-400 ring-offset-1"
        />
        {operationsQuery.isFetching ? <span className="text-xs text-slate-500">refreshing…</span> : null}
      </div>

      {!isScopedReview ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
          This is the full prepared set. For less context at once, go back to prepare changes and review one
          work item at a time. Only kept changes are applied to the vocabulary.
        </p>
      ) : (
        <p className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
          Decide each change once. The vocabulary stays unchanged until you apply the kept changes. Rejected
          changes stay out.
        </p>
      )}

      {actionError ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900">
          {actionError}
        </p>
      ) : null}

      {regenerateNotice ? (
        <div
          role="status"
          className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-950"
        >
          <p className="min-w-0 flex-1">{regenerateNotice}</p>
          <button
            type="button"
            onClick={() => setRegenerateNotice(null)}
            className="text-xs font-medium text-violet-800 hover:underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Proposed changes
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                {isScopedReview ? 'Review this work item' : 'Review changes'}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {isScopedReview
                  ? 'The AI proposed these changes for the selected work item. Keep what is correct, reject anything wrong, then apply the kept changes.'
                  : 'The AI proposed these changes for the selected direction. Keep what is correct, reject anything wrong, then apply the kept changes.'}
              </p>
            </div>
            {hasOperations ? (
              <button
                type="button"
                onClick={acceptAll}
                disabled={counts.approved === counts.total}
                className="shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 disabled:cursor-default disabled:opacity-60"
              >
                Accept all
              </button>
            ) : null}
          </div>

          <ActivitySummary projectId={projectId} iterationId={iterationId} />

          {operationsQuery.isLoading ? (
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-6 text-sm text-slate-600">
              Loading prepared changes…
            </div>
          ) : operationsQuery.isError ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-6 text-sm text-amber-900">
              <p className="font-medium">{(operationsQuery.error as Error).message}</p>
              <p className="mt-1">
                If the direction is not ready for review yet, prepare it from{' '}
                <Link to="/tasks" search={tasksSearch} className="font-medium underline">
                  the prepare changes page
                </Link>
                .
              </p>
            </div>
          ) : !hasOperations ? (
            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 px-4 py-6 text-sm text-amber-950">
              <p className="font-medium">No proposed changes for this direction.</p>
              <p className="mt-1 text-amber-900/90">
                Prepare or re-prepare the selected direction from the prepare changes page so the assistant can propose
                changes.
              </p>
            </div>
          ) : filteredOperations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-600">
              <p className="font-medium text-slate-800">
                No {summaryFilter === 'approved' ? 'kept' : summaryFilter === 'rejected' ? 'rejected' : 'pending'}{' '}
                changes in this view.
              </p>
              <button
                type="button"
                onClick={() => setSummaryFilter('all')}
                className="mt-2 text-xs font-semibold text-emerald-700 hover:underline"
              >
                Show all {counts.total} changes
              </button>
            </div>
          ) : (
            <ul className="space-y-2">
              {filteredOperations.map((op) => {
                const state = reviewOf(op.id)
                const refs = op.specification_references ?? op.references ?? []
                const rejectionReason = rejectionReasonById[op.id]?.trim()
                const updateChanges = buildOperationFieldChanges(ontologyQuery.data, op)
                const missingClasses = missingClassesById.get(op.id) ?? []
                return (
                  <li
                    key={op.id}
                    className={`overflow-hidden rounded-xl border bg-white shadow-sm ${
                      state === 'rejected'
                        ? 'border-rose-300 ring-1 ring-rose-200/80'
                        : state === 'approved'
                        ? 'border-emerald-300 ring-1 ring-emerald-200/80'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-3 p-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${operationStyles[op.operation_type]}`}
                          >
                            {operationLabels[op.operation_type]}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-medium ${targetStyles[op.target_type]}`}
                          >
                            {targetLabels[op.target_type]}
                          </span>
                          {state === 'rejected' && (
                            <span className="rounded bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-800">
                              Rejected
                            </span>
                          )}
                          {state === 'approved' && (
                            <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                              Kept
                            </span>
                          )}
                          {savedGuidanceIds[op.id] ? (
                            <span className="rounded bg-violet-100 px-2 py-0.5 text-[11px] font-medium text-violet-800">
                              Saved to guidance
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {op.label ?? op.uri}
                        </p>
                        <p className="mt-0.5 break-all font-mono text-[11px] text-slate-500">{op.uri}</p>
                        {op.definition ? (
                          <p className="mt-2 text-xs text-slate-700">{op.definition}</p>
                        ) : op.description ? (
                          <p className="mt-2 text-xs text-slate-700">{op.description}</p>
                        ) : null}
                        {state === 'rejected' ? (
                          <RejectionReasonEditor
                            reason={rejectionReasonById[op.id] ?? ''}
                            onReasonChange={(value) =>
                              setRejectionReasonById((prev) => ({ ...prev, [op.id]: value }))
                            }
                            saveAsGuidance={Boolean(rejectionReason) && !guidanceOptOutIds[op.id]}
                            onSaveAsGuidanceChange={(checked) =>
                              setGuidanceOptOutIds((prev) => ({ ...prev, [op.id]: !checked }))
                            }
                            guidanceAlreadySaved={Boolean(savedGuidanceIds[op.id])}
                            autoFocus={justRejectedId === op.id}
                          />
                        ) : null}
                        {missingClasses.length > 0 ? (
                          <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1.5 text-[11px] leading-5 text-amber-950">
                            Needs the class{missingClasses.length === 1 ? '' : 'es'}{' '}
                            <span className="font-semibold">
                              {missingClasses.map((cls) => cls.label).join(', ')}
                            </span>
                            , which {missingClasses.length === 1 ? 'is' : 'are'} not in the vocabulary yet. Keep the
                            change that creates {missingClasses.length === 1 ? 'it' : 'them'}, otherwise this change
                            cannot be applied.
                          </p>
                        ) : null}
                        <OperationUpdateDiff
                          operation={op}
                          changes={updateChanges}
                          isLoading={ontologyQuery.isLoading}
                        />
                        {op.target_type === 'attribute' && op.owning_class_uri ? (
                          <p className="mt-2 text-[11px] text-slate-500">
                            Domain:{' '}
                            <span className="font-medium text-slate-700" title={op.owning_class_uri}>
                              {classLabel(op.owning_class_uri, ontologyQuery.data, operations)}
                            </span>
                          </p>
                        ) : null}
                        {op.target_type === 'relationship' &&
                        op.source_class_uri &&
                        op.target_class_uri ? (
                          <p className="mt-2 text-[11px] text-slate-500">
                            Domain:{' '}
                            <span className="font-medium text-slate-700" title={op.source_class_uri}>
                              {classLabel(op.source_class_uri, ontologyQuery.data, operations)}
                            </span>{' '}
                            → Range:{' '}
                            <span className="font-medium text-slate-700" title={op.target_class_uri}>
                              {classLabel(op.target_class_uri, ontologyQuery.data, operations)}
                            </span>
                          </p>
                        ) : null}
                        {refs.length > 0 ? (
                          <details className="mt-2 text-[11px] text-slate-600">
                            <summary className="cursor-pointer text-slate-500">
                              {refs.length} reference{refs.length === 1 ? '' : 's'}
                            </summary>
                            <ul className="mt-1 list-disc pl-5">
                              {refs.map((ref, i) => (
                                <li key={`${op.id}-ref-${i}`} className="wrap-break-word">
                                  {ref}
                                </li>
                              ))}
                            </ul>
                          </details>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-col gap-1">
                        {state === 'pending' ? (
                          <>
                            <button
                              type="button"
                              className="rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
                              onClick={() => setReview(op.id, 'approved')}
                            >
                              Keep this change
                            </button>
                            <button
                              type="button"
                              className="rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
                              onClick={() => {
                                setReview(op.id, 'rejected')
                                setJustRejectedId(op.id)
                              }}
                            >
                              Reject this change
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                              onClick={() => setReview(op.id, 'pending')}
                            >
                              Cancel decision
                            </button>
                            {state === 'rejected' ? (
                              <button
                                type="button"
                                className="rounded border border-violet-200 bg-violet-50 px-2 py-1 text-[11px] font-medium text-violet-800 hover:bg-violet-100 disabled:opacity-60"
                                onClick={() => setRegenerateTargetId(op.id)}
                                disabled={regenerateMutation.isPending}
                              >
                                {regenerateMutation.isPending && regenerateMutation.variables === op.id
                                  ? 'Regenerating…'
                                  : 'Regenerate'}
                              </button>
                            ) : null}
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

        </div>

        <aside className="w-full shrink-0 space-y-4 lg:sticky lg:top-6 lg:w-96 lg:max-h-[calc(100vh-1.5rem)] lg:overflow-y-auto">
          {isScopedReview ? (
            <div className="hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:block">
              <ReviewDecisionProgress
                decidedCount={decidedCount}
                totalCount={counts.total}
                pendingCount={counts.pending}
                progressPercent={reviewProgressPercent}
              />
            </div>
          ) : null}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">Kept changes preview</h3>
            <p className="mt-1 text-xs text-slate-500">
              Projection of the {approvedOperations.length} kept change
              {approvedOperations.length === 1 ? '' : 's'}.
            </p>
            <DiffBlock title="Classes" added={diff.classesAdded} updated={diff.classesUpdated} deleted={diff.classesDeleted} />
            <DiffBlock
              title="Attributes"
              added={diff.attributesAdded}
              updated={diff.attributesUpdated}
              deleted={diff.attributesDeleted}
            />
            <DiffBlock
              title="Relationships"
              added={diff.relationshipsAdded}
              updated={diff.relationshipsUpdated}
              deleted={diff.relationshipsDeleted}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-xs text-slate-700">
            <p className="font-medium text-slate-900">Project context</p>
            <p className="mt-1 truncate" title={projectQuery.data?.name}>
              {projectQuery.data?.name ?? '—'}
            </p>
            <p className="mt-0.5 break-all font-mono text-[10px] text-slate-500">
              {projectQuery.data?.ontology_uri}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            {isScopedReview && counts.pending > 0 ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Decide {counts.pending} pending change{counts.pending === 1 ? '' : 's'} before applying.
              </p>
            ) : null}
            {blockedKeptCount > 0 ? (
              <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                {blockedKeptCount} kept change{blockedKeptCount === 1 ? ' needs a class' : 's need classes'} that{' '}
                {blockedKeptCount === 1 ? 'is' : 'are'} not kept. {blockedKeptCount === 1 ? 'It' : 'They'} will be
                skipped unless you keep the class too.
              </p>
            ) : null}
            <button
              type="button"
              disabled={
                applyMutation.isPending ||
                (isScopedReview ? !canFinalize : !isPrepared || approvedOperations.length === 0)
              }
              onClick={handleApplyClick}
              className="rounded-lg bg-emerald-600 py-2.5 text-center text-sm font-semibold text-white shadow-sm disabled:opacity-60"
              title={applyButtonTitle}
            >
              {applyButtonLabel}
            </button>
          </div>
        </aside>
      </div>

      {regenerateTargetId ? (
        <ConfirmDialog
          tone="default"
          headerLabel="Regenerate change"
          title="Regenerate this rejected change?"
          description={
            rejectionReasonById[regenerateTargetId]?.trim()
              ? 'The assistant proposes a replacement for this change only, using your rejection reason. Other changes of this work item stay as they are.'
              : 'The assistant proposes a replacement for this change only. Adding a reason first gives it a better hint. Other changes of this work item stay as they are.'
          }
          confirmLabel="Regenerate"
          onConfirm={() => handleRegenerateChange(regenerateTargetId)}
          onCancel={() => setRegenerateTargetId(null)}
        />
      ) : null}

      {finalizeConfirmOpen ? (
        <ConfirmDialog
          tone="primary"
          title={
            finishesWithoutChanges
              ? 'Finish this work item without changes?'
              : `Apply ${approvedOperations.length} change${approvedOperations.length === 1 ? '' : 's'} to the vocabulary?`
          }
          description={
            finishesWithoutChanges
              ? 'All proposed changes were rejected, so the vocabulary stays as it is. Rejection reasons marked as guidance are saved.'
              : 'Kept changes are written to the vocabulary. The linked Dataspecer vocabulary and the OFN export are updated automatically. Rejected changes are left out.'
          }
          confirmLabel={finishesWithoutChanges ? 'Finish work item' : 'Apply changes'}
          isConfirmPending={applyMutation.isPending}
          onConfirm={() => applyMutation.mutate()}
          onCancel={() => setFinalizeConfirmOpen(false)}
        />
      ) : null}
    </div>
  )
}

type DiffBlockProps = {
  title: string
  added: string[]
  updated: string[]
  deleted: string[]
}

function DiffBlock({ title, added, updated, deleted }: DiffBlockProps) {
  const empty = added.length === 0 && updated.length === 0 && deleted.length === 0
  return (
    <div className="mt-3 first-of-type:mt-4">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">{title}</h4>
      {empty ? (
        <p className="mt-1 text-xs text-slate-400">—</p>
      ) : (
        <ul className="mt-1 space-y-1 font-mono text-[11px] text-slate-700">
          {added.map((label) => (
            <li key={`+${label}`} className="text-emerald-700">
              + {label}
            </li>
          ))}
          {updated.map((label) => (
            <li key={`~${label}`} className="text-amber-700">
              ~ {label}
            </li>
          ))}
          {deleted.map((label) => (
            <li key={`-${label}`} className="text-rose-700">
              − {label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type RejectionReasonEditorProps = {
  reason: string
  onReasonChange: (value: string) => void
  saveAsGuidance: boolean
  onSaveAsGuidanceChange: (value: boolean) => void
  guidanceAlreadySaved: boolean
  autoFocus: boolean
}

function RejectionReasonEditor({
  reason,
  onReasonChange,
  saveAsGuidance,
  onSaveAsGuidanceChange,
  guidanceAlreadySaved,
  autoFocus,
}: RejectionReasonEditorProps) {
  const hasReason = reason.trim().length > 0

  return (
    <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50/60 p-3">
      <label className="block text-[11px] font-medium uppercase tracking-wide text-rose-900/80">
        Why is it wrong? <span className="normal-case tracking-normal text-rose-900/60">(optional)</span>
      </label>
      <textarea
        value={reason}
        onChange={(event) => onReasonChange(event.target.value)}
        rows={2}
        autoFocus={autoFocus}
        placeholder='e.g. "The act does not define this concept" or "This should be an attribute, not a class."'
        className="mt-1 w-full rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-xs text-slate-800 placeholder:text-slate-400"
      />
      <label className="mt-2 flex items-start gap-2">
        <input
          type="checkbox"
          checked={saveAsGuidance || guidanceAlreadySaved}
          disabled={!hasReason || guidanceAlreadySaved}
          onChange={(event) => onSaveAsGuidanceChange(event.target.checked)}
          className="mt-0.5 rounded border-rose-300 text-rose-700 focus:ring-rose-500"
        />
        <span className="text-[11px] leading-5 text-slate-700">
          Save reason as project guidance for future work
          {guidanceAlreadySaved ? (
            <span className="ml-1 text-slate-500">(already saved)</span>
          ) : (
            <span className="block text-slate-500">Saved when you finish this review or regenerate.</span>
          )}
        </span>
      </label>
    </div>
  )
}

function ReviewDecisionProgress({
  decidedCount,
  totalCount,
  pendingCount,
  progressPercent,
}: {
  decidedCount: number
  totalCount: number
  pendingCount: number
  progressPercent: number
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-xs font-semibold uppercase tracking-wide text-emerald-800">
        <span>Review progress</span>
        <span>{progressPercent}%</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-emerald-100">
        <div className="h-full rounded-full bg-emerald-600" style={{ width: `${progressPercent}%` }} />
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-700">
        {decidedCount} of {totalCount} decided
        {pendingCount > 0 ? (
          <>
            {' '}
            · {pendingCount} still pending
          </>
        ) : (
          <> · ready to apply</>
        )}
      </p>
    </div>
  )
}

type OperationUpdateDiffProps = {
  operation: OntologyOperationModel
  changes: OperationFieldChange[]
  isLoading: boolean
}

function OperationUpdateDiff({ operation, changes, isLoading }: OperationUpdateDiffProps) {
  if (operation.operation_type !== 'update') return null

  if (isLoading) {
    return <p className="mt-2 text-[11px] text-slate-500">Loading current ontology values…</p>
  }

  if (changes.length === 0) {
    return (
      <p className="mt-2 text-[11px] text-slate-500">
        No field differences detected against the current ontology.
      </p>
    )
  }

  return (
    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-900">What changes</p>
      <ul className="mt-2 space-y-2">
        {changes.map((change) => (
          <li key={`${operation.id}-${change.field}`} className="text-[11px] leading-5 text-slate-700">
            <span className="font-medium text-slate-900">{change.field}</span>
            <div className="mt-0.5 rounded border border-rose-200/80 bg-white px-2 py-1 text-rose-900 line-through decoration-rose-400/80">
              {change.before}
            </div>
            <div className="mt-1 rounded border border-emerald-200/80 bg-white px-2 py-1 text-emerald-900">
              {change.after}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

type SummaryFilterChipProps = {
  label: string
  active: boolean
  onClick: () => void
  className: string
  activeClassName: string
}

function SummaryFilterChip({
  label,
  active,
  onClick,
  className,
  activeClassName,
}: SummaryFilterChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold transition ${className} ${
        active ? activeClassName : ''
      }`}
    >
      {label}
    </button>
  )
}

function toErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Request failed.'
}

function toDecision(operation: OntologyOperationModel): OperationDecisionModel {
  const name = operation.label ?? operation.uri.split(/[#/]/).pop() ?? operation.uri
  return {
    operation_id: operation.id,
    label: `${operationLabels[operation.operation_type].toLowerCase()} ${operation.target_type} ${name}`,
  }
}
