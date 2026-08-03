import { useAtomValue, useSetAtom } from 'jotai';
import { AlertTriangle } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, ButtonText } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import {
  acceptBlockersAtom,
  applyDeliveryActionAtom,
  selectedDeliveryAtom,
} from '../state/delivery-atoms';
import {
  allowedActions,
  CANCEL_REASONS,
  type DeliveryTransition,
} from '../utils/delivery-status';

/** Why the order cannot be promised — shown before the button, not after. */
function Blockers({ messages }: { messages: string[] }) {
  return (
    <View className="gap-1 rounded-lg border border-destructive/40 p-3">
      <View className="flex-row items-center gap-1.5">
        <Icon as={AlertTriangle} size="xs" className="text-destructive" />
        <Text size="xs" className="font-medium text-destructive">
          Belum bisa diterima
        </Text>
      </View>
      {messages.map((message) => (
        <Text key={message} size="xs" className="text-muted-foreground">
          {message}
        </Text>
      ))}
    </View>
  );
}

/**
 * Ending an order early always costs a reason. Chips rather than a text box:
 * the answer is one of five things and the counter is busy.
 */
function ReasonPicker({
  transition,
  onPick,
  onDismiss,
}: {
  transition: DeliveryTransition;
  onPick: (reason: string) => void;
  onDismiss: () => void;
}) {
  return (
    <View className="gap-2 rounded-lg border border-border p-3">
      <Text size="xs" className="font-medium text-foreground">
        Alasan {transition.label.toLowerCase()}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {CANCEL_REASONS.map((reason) => (
          <Pressable
            key={reason}
            accessibilityRole="button"
            onPress={() => onPick(reason)}
            className="rounded-full border border-border px-3 py-1.5 active:bg-secondary">
            <Text size="xs" className="text-foreground">
              {reason}
            </Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onDismiss}
        className="self-start rounded-md py-1 active:bg-secondary">
        <Text size="xs" className="text-muted-foreground">
          Batal
        </Text>
      </Pressable>
    </View>
  );
}

/**
 * The action bar, rendered from the status machine rather than from a chain of
 * conditions: whatever `allowedActions` returns for the current status is what
 * the cashier can press, so a new state shows up here on its own.
 */
export function DeliveryActions() {
  const order = useAtomValue(selectedDeliveryAtom);
  const blockers = useAtomValue(acceptBlockersAtom);
  const apply = useSetAtom(applyDeliveryActionAtom);

  // Which danger action is waiting for its reason. Draft interaction state that
  // is thrown away the moment it resolves, so it stays local.
  const [pending, setPending] = useState<DeliveryTransition | null>(null);

  if (!order) return null;

  const actions = allowedActions(order.status);
  if (actions.length === 0) {
    return (
      <Text size="xs" className="text-center text-muted-foreground">
        Pesanan sudah selesai — tidak ada tindakan lagi.
      </Text>
    );
  }

  if (pending) {
    return (
      <ReasonPicker
        transition={pending}
        onPick={(reason) => {
          apply(pending.action, reason);
          setPending(null);
        }}
        onDismiss={() => setPending(null)}
      />
    );
  }

  const blocked = blockers.length > 0;

  return (
    <View className="gap-2">
      {order.status === 'NEW' && blocked ? <Blockers messages={blockers} /> : null}

      <View className="flex-row gap-2">
        {actions.map((transition) => (
          <Button
            key={transition.action}
            size="lg"
            variant={transition.tone === 'danger' ? 'outline' : 'default'}
            // Only accepting is gated: rejecting an unfillable order is exactly
            // what the cashier should still be able to do.
            isDisabled={transition.action === 'ACCEPT' && blocked}
            onPress={() =>
              transition.requiresReason
                ? setPending(transition)
                : apply(transition.action)
            }
            className="flex-1">
            <ButtonText
              className={transition.tone === 'danger' ? 'text-destructive' : ''}>
              {transition.label}
            </ButtonText>
          </Button>
        ))}
      </View>
    </View>
  );
}
