/** What the row over the message box says. offer: how much more a reply takes. after: once this reply is there. going: right now. done: how much more it took and takes. no: it didn't work. */
export type Row = null | { is: 'offer'; more: string } | { is: 'after' } | { is: 'going' } | { is: 'done'; was: string; more: string } | { is: 'no' }

declare module 'claude-code' {
  interface PluginState {
    projects: { tick: number; back: string; part: 'goals' | 'later' | 'shared'; long: Row }
  }
}
export type Tick = number
