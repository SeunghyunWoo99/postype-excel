import { Check, Cross } from './icons';

export function FormulaBar({ address, value }: { address: string; value: string }) {
  return (
    <div class="fx">
      <div class="namebox">{address}</div>
      <div class="ops">
        <Cross />
        <Check />
        <i>fx</i>
      </div>
      <div class="value" title={value}>
        {value}
      </div>
    </div>
  );
}
