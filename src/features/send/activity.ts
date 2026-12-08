import { emitChange } from '@/db/events';
import type { Db } from '@/db/types';

import { logActivity } from '../activity/repo';
import { typeLabel, type DocumentRow } from '../documents/repo';
import { TARGET_LABEL, type SendTarget } from './targets';

/**
 * Records that a document was opened in another app to send. Opero can't know whether the
 * user pressed Send there, so the log says "opened"; "Sent" is only set when they confirm.
 */
export async function logSendOpened(db: Db, workspaceId: string, doc: Pick<DocumentRow, 'id' | 'type' | 'number' | 'customer_id'>, target: SendTarget): Promise<void> {
  await logActivity(db, {
    workspaceId, entityType: 'document', entityId: doc.id, customerId: doc.customer_id, kind: 'document.shared',
    summary: `${typeLabel(doc.type)} ${doc.number ?? ''} opened in ${TARGET_LABEL[target]}`.replace(/\s+/g, ' '),
  });
  emitChange('activity_events');
}
