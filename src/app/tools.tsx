import { useState } from 'react';
import { View } from 'react-native';

import { HeroCard, InfoNote, PageHeader, SummaryRow } from '@/components/ledger';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Text } from '@/components/text';
import { TextField } from '@/components/text-field';
import {
  addTax, breakEven, hourlyRate, jobPrice, marginFromCostAndPrice, parsePercentInput, priceForMargin, priceForMarkup, removeTax,
} from '@/features/tools/calculators';
import { formatCode, formatQuantity, formatRateBp, parseMoneyInput, parseQuantityInput } from '@/lib/money';
import { useWorkspace } from '@/providers/workspace-provider';
import { space } from '@/theme/tokens';

type Tool = 'margin' | 'job' | 'rate' | 'breakeven' | 'tax';

/** Business tools: check a margin, price a job, set an hourly rate, find break-even, add or remove tax. Offline. */
export default function Tools() {
  const [tool, setTool] = useState<Tool>('margin');
  return (
    <Screen>
      <PageHeader title="Business tools" subtitle="Quick sums for pricing your work. Nothing is saved." />
      <Segmented
        value={tool}
        onChange={setTool}
        options={[
          { value: 'margin', label: 'Margin' },
          { value: 'job', label: 'Job' },
          { value: 'rate', label: 'Rate' },
          { value: 'breakeven', label: 'Break-even' },
          { value: 'tax', label: 'Tax' },
        ]}
      />
      {tool === 'margin' ? <MarginTool /> : tool === 'job' ? <JobTool /> : tool === 'rate' ? <RateTool /> : tool === 'breakeven' ? <BreakEvenTool /> : <TaxTool />}
    </Screen>
  );
}

function useMoney() {
  const ws = useWorkspace();
  return {
    currency: ws.currency,
    parse: (t: string) => (t.trim() ? parseMoneyInput(t, ws.currency) : null),
    show: (m: number) => formatCode(m, ws.currency, ws.locale),
  };
}

const pct = (bp: number | null) => (bp === null ? '—' : formatRateBp(bp));

function MarginTool() {
  const { currency, parse, show } = useMoney();
  const [mode, setMode] = useState<'price' | 'margin' | 'markup'>('price');
  const [cost, setCost] = useState('');
  const [other, setOther] = useState('');
  const c = parse(cost);
  const price = mode === 'price' ? parse(other) : c === null ? null : (() => {
    const bp = parsePercentInput(other);
    if (bp === null) return null;
    return mode === 'margin' ? priceForMargin(c, bp) : priceForMarkup(c, bp);
  })();
  const r = c !== null && price !== null ? marginFromCostAndPrice(c, price) : null;
  const impossible = mode === 'margin' && c !== null && parsePercentInput(other) !== null && price === null;

  return (
    <View style={{ gap: space.md }}>
      <Segmented
        value={mode}
        onChange={(m) => { setMode(m); setOther(''); }}
        options={[{ value: 'price', label: 'I know the price' }, { value: 'margin', label: 'Target margin' }, { value: 'markup', label: 'Markup' }]}
      />
      <TextField label={`Your cost (${currency})`} hint="Materials, subcontractors, hours at cost" value={cost} onChangeText={setCost} keyboardType="decimal-pad" />
      <TextField
        label={mode === 'price' ? `Selling price (${currency})` : mode === 'margin' ? 'Margin you want (%)' : 'Markup on cost (%)'}
        value={other}
        onChangeText={setOther}
        keyboardType="decimal-pad"
      />
      {r && price !== null ? (
        <>
          <HeroCard overline={mode === 'price' ? 'Profit' : 'Charge'} title={show(mode === 'price' ? r.profitMinor : price)} meta={`Margin ${pct(r.marginBp)} · Markup ${pct(r.markupBp)}`} />
          <View>
            <SummaryRow label="Price" value={show(price)} />
            <SummaryRow label="Cost" value={show(c!)} />
            <SummaryRow label="Profit" value={show(r.profitMinor)} strong />
          </View>
          {r.profitMinor < 0 ? <InfoNote icon="alert-circle-outline">You’d lose money at this price.</InfoNote> : null}
        </>
      ) : impossible ? (
        <InfoNote icon="alert-circle-outline">A margin has to be under 100% — profit can’t be more than the whole price.</InfoNote>
      ) : null}
      <Text variant="caption" color="textMuted">Margin is profit as a share of the price. Markup is profit as a share of your cost. A 50% markup is only a 33.3% margin.</Text>
    </View>
  );
}

function RateTool() {
  const { currency, parse, show } = useMoney();
  const [income, setIncome] = useState('');
  const [costs, setCosts] = useState('');
  const [tax, setTax] = useState('');
  const [hours, setHours] = useState('25');
  const [weeks, setWeeks] = useState('46');
  const inc = parse(income);
  const cst = costs.trim() ? parse(costs) : 0;
  const taxBp = tax.trim() ? parsePercentInput(tax, 9999) : 0;
  const h = parseQuantityInput(hours);
  const w = /^\d{1,2}$/.test(weeks.trim()) ? Number(weeks.trim()) : null;
  const r = inc !== null && cst !== null && taxBp !== null && h && w && w <= 52 ? hourlyRate({ incomeMinor: inc, costsMinor: cst, taxBp, billableHoursMilli: h, weeks: w }) : null;

  return (
    <View style={{ gap: space.md }}>
      <TextField label={`Yearly take-home you want (${currency})`} value={income} onChangeText={setIncome} keyboardType="decimal-pad" />
      <TextField label={`Yearly business costs (${currency})`} hint="Software, equipment, insurance, workspace" optional value={costs} onChangeText={setCosts} keyboardType="decimal-pad" />
      <TextField label="Income tax you expect (%)" hint="Leave empty to skip; check your own rate" optional value={tax} onChangeText={setTax} keyboardType="decimal-pad" />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}><TextField label="Billable hours a week" value={hours} onChangeText={setHours} keyboardType="decimal-pad" /></View>
        <View style={{ flex: 1 }}><TextField label="Weeks worked a year" value={weeks} onChangeText={setWeeks} keyboardType="number-pad" /></View>
      </View>
      {r ? (
        <>
          <HeroCard overline="Charge at least" title={`${show(r.hourlyMinor)} / hour`} meta={`${show(r.dailyMinor)} for an 8-hour day`} />
          <View>
            <SummaryRow label="Revenue needed a year" value={show(r.revenueMinor)} />
            <SummaryRow label="Billable hours a year" value={formatQuantity(r.billableHoursMilli)} />
          </View>
        </>
      ) : null}
      <Text variant="caption" color="textMuted">Only count hours you can bill — admin, sales and travel time are paid for by your rate. Most freelancers bill 20–30 hours a week.</Text>
    </View>
  );
}

function BreakEvenTool() {
  const { currency, parse, show } = useMoney();
  const [fixed, setFixed] = useState('');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const f = parse(fixed);
  const p = parse(price);
  const c = cost.trim() ? parse(cost) : 0;
  const r = f !== null && p !== null && c !== null ? breakEven(f, p, c) : null;
  const never = f !== null && p !== null && c !== null && r === null;

  return (
    <View style={{ gap: space.md }}>
      <TextField label={`Fixed costs a month (${currency})`} hint="Rent, software, phone, insurance" value={fixed} onChangeText={setFixed} keyboardType="decimal-pad" />
      <TextField label={`Price per job (${currency})`} value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
      <TextField label={`Cost per job (${currency})`} hint="Materials or subcontractors for one job" optional value={cost} onChangeText={setCost} keyboardType="decimal-pad" />
      {r ? (
        <>
          <HeroCard overline="Break-even" title={`${r.jobs} ${r.jobs === 1 ? 'job' : 'jobs'} a month`} meta={`${show(r.revenueMinor)} in sales covers your costs`} />
          <SummaryRow label="Each job leaves" value={show(r.contributionMinor)} strong />
        </>
      ) : never ? (
        <InfoNote icon="alert-circle-outline">Each job costs as much as you charge, so more jobs won’t cover your fixed costs. Raise the price or lower the cost per job.</InfoNote>
      ) : null}
    </View>
  );
}

function JobTool() {
  const { currency, parse, show } = useMoney();
  const [hours, setHours] = useState('');
  const [rate, setRate] = useState('');
  const [materials, setMaterials] = useState('');
  const [other, setOther] = useState('');
  const [margin, setMargin] = useState('');
  const [tax, setTax] = useState('');
  const h = hours.trim() ? parseQuantityInput(hours) : 0;
  const m = margin.trim() ? parsePercentInput(margin, 9999) : 0;
  const t = tax.trim() ? parsePercentInput(tax, 10000) : 0;
  const money = [parse(rate) ?? 0, parse(materials) ?? 0, parse(other) ?? 0] as const;
  const anything = Boolean(hours.trim() || materials.trim() || other.trim());
  const r = anything && h !== null && m !== null && t !== null
    ? jobPrice({ hoursMilli: h, hourlyCostMinor: money[0], materialsMinor: money[1], otherCostsMinor: money[2], marginBp: m, taxBp: t })
    : null;

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}><TextField label="Hours" value={hours} onChangeText={setHours} keyboardType="decimal-pad" error={h === null ? 'Up to 3 decimals' : undefined} /></View>
        <View style={{ flex: 1.4 }}><TextField label={`Cost of an hour (${currency})`} value={rate} onChangeText={setRate} keyboardType="decimal-pad" /></View>
      </View>
      <TextField label={`Materials & parts (${currency})`} value={materials} onChangeText={setMaterials} keyboardType="decimal-pad" />
      <TextField label={`Other costs (${currency})`} hint="Travel, equipment hire, subcontractors" value={other} onChangeText={setOther} keyboardType="decimal-pad" />
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}><TextField label="Margin (%)" value={margin} onChangeText={setMargin} keyboardType="decimal-pad" error={m === null ? 'Below 100%' : undefined} /></View>
        <View style={{ flex: 1 }}><TextField label="Tax (%)" optional value={tax} onChangeText={setTax} keyboardType="decimal-pad" error={t === null ? '0–100' : undefined} /></View>
      </View>
      {r ? (
        <>
          <HeroCard overline="Quote (before tax)" title={show(r.priceMinor)} meta={`Profit ${show(r.profitMinor)} on ${show(r.costMinor)} of costs`} />
          <View>
            <SummaryRow label="Labour" value={show(r.labourMinor)} />
            <SummaryRow label="Total cost" value={show(r.costMinor)} />
            <SummaryRow label="Profit" value={show(r.profitMinor)} color="success" />
            {t ? <SummaryRow label={`Tax at ${formatRateBp(t)}`} value={show(r.taxMinor)} /> : null}
            <SummaryRow label="Customer pays" value={show(r.totalMinor)} strong />
          </View>
          <InfoNote>Tip: on a quote, add your cost to each line and Opero shows this profit for you.</InfoNote>
        </>
      ) : null}
    </View>
  );
}

function TaxTool() {
  const { currency, parse, show } = useMoney();
  const [mode, setMode] = useState<'add' | 'remove'>('add');
  const [amount, setAmount] = useState('');
  const [rate, setRate] = useState('');
  const a = parse(amount);
  const bp = parsePercentInput(rate, 10000);
  const r = a !== null && bp !== null ? (mode === 'add' ? addTax(a, bp) : removeTax(a, bp)) : null;

  return (
    <View style={{ gap: space.md }}>
      <Segmented value={mode} onChange={setMode} options={[{ value: 'add', label: 'Add tax' }, { value: 'remove', label: 'Remove tax' }]} />
      <TextField label={mode === 'add' ? `Amount before tax (${currency})` : `Amount including tax (${currency})`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <TextField label="Tax rate (%)" hint="Your VAT, GST or sales tax rate" value={rate} onChangeText={setRate} keyboardType="decimal-pad" />
      {r ? (
        <>
          <HeroCard overline={mode === 'add' ? 'Total with tax' : 'Before tax'} title={show(mode === 'add' ? r.grossMinor : r.netMinor)} meta={`Tax ${show(r.taxMinor)}`} />
          <View>
            <SummaryRow label="Before tax" value={show(r.netMinor)} />
            <SummaryRow label={`Tax at ${formatRateBp(bp!)}`} value={show(r.taxMinor)} />
            <SummaryRow label="Total" value={show(r.grossMinor)} strong />
          </View>
        </>
      ) : null}
    </View>
  );
}
