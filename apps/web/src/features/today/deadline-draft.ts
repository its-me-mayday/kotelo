import { isRecurrence, parseAmount, validDate, type Recurrence } from '@kotelo/domain';

export interface DeadlineDraft {
  readonly title: string;
  readonly dueOn: string;
  readonly amountCents: number | null;
  readonly recurrence: Recurrence;
  readonly autoPay: boolean;
}

export const readDeadlineForm = (form: FormData): DeadlineDraft | null | undefined => {
  if (form.get('withDeadline') !== 'on') {
    return null;
  }
  const field = (name: string): string => {
    const value = form.get(name);
    return typeof value === 'string' ? value.trim() : '';
  };
  const title = field('deadlineTitle').slice(0, 200);
  const dueOn = field('deadlineDueOn');
  const amountCents = parseAmount(field('deadlineAmount'));
  const wanted = field('deadlineRecurrence');
  const candidate = wanted === '' ? 'none' : wanted;
  const recurrence = isRecurrence(candidate) ? candidate : undefined;
  if (title === '' || !validDate(dueOn) || amountCents === undefined || recurrence === undefined) {
    return undefined;
  }
  return { title, dueOn, amountCents, recurrence, autoPay: form.get('deadlineAutoPay') === 'on' };
};
