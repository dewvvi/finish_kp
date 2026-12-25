import type { Response } from 'express';
import type { SSEEvent } from '../types/pos.js';

interface SSEClient {
  id: string;
  res: Response;
  channel: 'admin' | 'table';
  tableNumber?: string;
}

class SSEHub {
  private clients = new Map<string, SSEClient>();

  addClient(
    id: string,
    res: Response,
    channel: 'admin' | 'table',
    tableNumber?: string
  ): void {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    res.write(`retry: 3000

`);
    this.clients.set(id, { id, res, channel, tableNumber });

    const keepAlive = setInterval(() => {
      if (!res.writableEnded) {
        res.write(`: heartbeat ${Date.now()}

`);
      }
    }, 25000);

    res.on('close', () => {
      clearInterval(keepAlive);
      this.clients.delete(id);
    });
  }

  sendToClient(client: SSEClient, event: SSEEvent): void {
    if (client.res.writableEnded) return;
    client.res.write(`event: ${event.type}
`);
    client.res.write(`data: ${JSON.stringify(event)}

`);
  }

  /**
   * Memancarkan pembaruan real-time ke seluruh dashboard Kasir yang terhubung,
   * sekaligus meneruskan event pesanan/meja ke pelanggan QR Menu pada meja terkait.
   */
  broadcast(event: SSEEvent): void {
    for (const client of this.clients.values()) {
      if (client.channel === 'admin') {
        this.sendToClient(client, event);
      } else if (client.channel === 'table' && client.tableNumber) {
        if (
          event.type === 'order:created' ||
          event.type === 'order:updated'
        ) {
          if (event.payload.order.tableNumber === client.tableNumber) {
            const safeOrder = { ...event.payload.order };
            delete (safeOrder as { customerPhone?: string }).customerPhone;
            const safeEvent: SSEEvent =
              event.type === 'order:created'
                ? {
                    type: 'order:created',
                    payload: { ...event.payload, order: safeOrder },
                  }
                : {
                    type: 'order:updated',
                    payload: { ...event.payload, order: safeOrder },
                  };
            this.sendToClient(client, safeEvent);
          }
        } else if (event.type === 'table:updated') {
          if (event.payload.number === client.tableNumber) {
            this.sendToClient(client, event);
          }
        } else if (
          event.type === 'menu:created' ||
          event.type === 'menu:updated' ||
          event.type === 'menu:deleted' ||
          event.type === 'category:created' ||
          event.type === 'category:updated' ||
          event.type === 'category:deleted'
        ) {
          this.sendToClient(client, event);
        }
      }
    }
  }

  getConnectedCount(): number {
    return this.clients.size;
  }
}

export const sseHub = new SSEHub();
