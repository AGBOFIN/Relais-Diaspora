<?php

namespace App\Events;

use App\Modules\Payment\Infrastructure\Models\Payment;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/** Le paiement a changé d'état (séquestre, versement, clôture, litige…). */
class PaymentUpdated implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public readonly Payment $payment) {}

    /** @return array<int, PrivateChannel> */
    public function broadcastOn(): array
    {
        return [new PrivateChannel("mission.{$this->payment->mission_id}")];
    }

    public function broadcastAs(): string
    {
        return 'PaymentUpdated';
    }

    /** @return array<string, mixed> */
    public function broadcastWith(): array
    {
        return [
            'payment_id' => $this->payment->id,
            'mission_id' => $this->payment->mission_id,
            'state' => $this->payment->state->value ?? $this->payment->state,
        ];
    }
}
