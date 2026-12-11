'use server';

import { revalidatePath } from 'next/cache';
import { loadContracts, loadDocument, loadViewer } from '../../../../adapters/supabase/readers';
import { linkBill } from '../../../../adapters/supabase/writers';
import { canEditDocument } from '../../../../features/documents/detail';
import { linkableGroups } from '../../../../features/house/bills';
import { categoryGroup } from '../../../../features/today/labels';

export async function linkBills(form: FormData): Promise<void> {
  const viewer = await loadViewer();
  const membership = viewer?.membership ?? null;
  const contractId = form.get('contractId');
  if (membership === null || typeof contractId !== 'string') {
    return;
  }
  const contracts = await loadContracts();
  if (!contracts.some((contract) => contract.id === contractId)) {
    return;
  }
  const ids = form.getAll('documentId').filter((id): id is string => typeof id === 'string');
  for (const id of ids) {
    const document = await loadDocument(id);
    if (
      document !== null &&
      linkableGroups.includes(categoryGroup(document.category)) &&
      !contracts.some((item) => item.documentId === id) &&
      canEditDocument(document, membership)
    ) {
      await linkBill(id, contractId);
    }
  }
  revalidatePath('/documents/[id]', 'page');
}
