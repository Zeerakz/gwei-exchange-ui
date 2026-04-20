/**
 * Multi-Tab Infrastructure
 *
 * Provides leader election and data sharing between browser tabs.
 * Following Jupiter's pattern for efficient resource management.
 */

export { leaderElection } from './leader-election'
export { dataChannel } from './data-channel'
export type { DataChannelType, DataMessage, DataCallback } from './data-channel'

// Re-export React hook from hooks folder
export { useIsLeader } from '@/hooks/useIsLeader'
