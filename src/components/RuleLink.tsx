export function RuleLink({ id, onSelect }: { id: string; onSelect: (id: string) => void }) {
  return (
    <button type="button" className="link" onClick={() => onSelect(id)}>
      {id}
    </button>
  )
}
