import { useCallback, useEffect, useState } from 'react'
import { ENGINE_URL, listRuleSets } from './api'
import { RuleSetDetails, type Tab } from './components/RuleSetDetails'
import { RuleSetList } from './components/RuleSetList'
import { useAsync } from './useAsync'

/** What the page shows; kept in the URL so links can be shared and Back works. */
interface Selection {
  ruleSet: string | null
  rule: string | null
  tab: Tab
}

const NONE: Selection = { ruleSet: null, rule: null, tab: 'rules' }
const TABS: Tab[] = ['rules', 'evaluate', 'json']

const loadRuleSets = (_key: string, signal: AbortSignal) => listRuleSets(signal)

function readUrl(): Selection {
  const p = new URLSearchParams(window.location.search)
  const tab = p.get('tab') as Tab | null
  return {
    ruleSet: p.get('rule_set'),
    rule: p.get('rule'),
    tab: tab && TABS.includes(tab) ? tab : 'rules',
  }
}

function writeUrl(sel: Selection) {
  const p = new URLSearchParams()
  if (sel.ruleSet) {
    p.set('rule_set', sel.ruleSet)
    if (sel.tab !== 'rules') p.set('tab', sel.tab)
    if (sel.rule) p.set('rule', sel.rule)
  }
  const query = p.toString()
  const url = `${window.location.pathname}${query ? `?${query}` : ''}`
  if (url !== `${window.location.pathname}${window.location.search}`) window.history.pushState(null, '', url)
}

export default function App() {
  const [selection, setSelection] = useState<Selection>(readUrl)
  const [ruleSets, reloadRuleSets] = useAsync('rule-sets', loadRuleSets)

  useEffect(() => {
    const onPop = () => setSelection(readUrl())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const select = useCallback((sel: Selection) => {
    setSelection(sel)
    writeUrl(sel)
  }, [])

  return (
    <div className="app">
      <header className="topbar">
        <h1>Rule engine</h1>
        <span className="muted small" title="Set VITE_ENGINE_URL to change">
          {ENGINE_URL}
        </span>
      </header>
      <div className="layout">
        <RuleSetList
          state={ruleSets}
          selected={selection.ruleSet}
          onSelect={(ruleSet) => select({ ...NONE, ruleSet, tab: selection.tab })}
          onReload={reloadRuleSets}
        />
        <main className="main">
          {selection.ruleSet ? (
            <RuleSetDetails
              key={selection.ruleSet}
              name={selection.ruleSet}
              tab={selection.tab}
              onTab={(tab) => select({ ...selection, tab })}
              selectedRule={selection.rule}
              onSelectRule={(rule) => select({ ...selection, rule })}
            />
          ) : (
            <div className="empty">
              <p>Select a rule set to see its rules or evaluate it.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
