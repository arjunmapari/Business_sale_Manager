import { formatTimelineItemText } from '../src/services/shareService';
import { TimelineItem } from '../src/types/models';

describe('shareService formatting', () => {
  test('formats purchase timeline item for WhatsApp sharing', () => {
    const item: TimelineItem = {
      key: 'purchase-1',
      type: 'purchase',
      id: 1,
      wholesaler_id: 10,
      record_date: '2026-12-04',
      sort_timestamp: '2026-12-04T10:00:00.000Z',
      created_at: '2026-12-04T10:00:00.000Z',
      updated_at: '2026-12-04T10:00:00.000Z',
      purchase: {
        id: 1,
        wholesaler_id: 10,
        amount: 24500,
        purchase_date: '2026-12-04',
        description: '30 pcs Cotton Kurtis',
        created_at: '2026-12-04T10:00:00.000Z',
        updated_at: '2026-12-04T10:00:00.000Z',
      },
      attachments: [],
    };

    const text = formatTimelineItemText(item, 'Laxmi Textiles', '₹');
    expect(text).toContain('PURCHASE RECORD');
    expect(text).toContain('Laxmi Textiles');
    expect(text).toContain('₹24,500');
    expect(text).toContain('30 pcs Cotton Kurtis');
  });

  test('formats payment timeline item for WhatsApp sharing', () => {
    const item: TimelineItem = {
      key: 'payment-2',
      type: 'payment',
      id: 2,
      wholesaler_id: 10,
      record_date: '2026-12-04',
      sort_timestamp: '2026-12-04T11:00:00.000Z',
      created_at: '2026-12-04T11:00:00.000Z',
      updated_at: '2026-12-04T11:00:00.000Z',
      payment: {
        id: 2,
        wholesaler_id: 10,
        amount: 10000,
        payment_date: '2026-12-04',
        payment_method: 'UPI',
        notes: 'GPay settled',
        created_at: '2026-12-04T11:00:00.000Z',
        updated_at: '2026-12-04T11:00:00.000Z',
      },
      attachments: [],
    };

    const text = formatTimelineItemText(item, 'Laxmi Textiles', '₹');
    expect(text).toContain('PAYMENT RECORD');
    expect(text).toContain('₹10,000');
    expect(text).toContain('UPI');
    expect(text).toContain('GPay settled');
  });
});
