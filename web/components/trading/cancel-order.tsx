import { cancelOrder } from "@/lib/actions/orders";
import { SubmitButton } from "@/components/ui/submit-button";

export function CancelOrder({ orderId }: { orderId: number }) {
  return (
    <form action={cancelOrder}>
      <input type="hidden" name="orderId" value={orderId} />
      <SubmitButton variant="ghost" size="sm" pendingLabel="Canceling…">
        Cancel
      </SubmitButton>
    </form>
  );
}
