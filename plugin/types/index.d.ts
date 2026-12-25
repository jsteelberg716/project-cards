declare module 'claude-code' {
  interface PluginState {
    projects: { tick: number; back: string; part: 'goals' | 'later' | 'shared' }
  }
}
export type Tick = number
