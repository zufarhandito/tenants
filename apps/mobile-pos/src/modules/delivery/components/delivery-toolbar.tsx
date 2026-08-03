import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Search } from 'lucide-react-native';
import { memo } from 'react';
import { View } from 'react-native';

import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Input, InputField, InputSlot } from '@/components/ui/input';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import {
  DELIVERY_FILTERS,
  deliveryCountAtom,
  deliveryCountAtomFamily,
  deliveryFilterAtom,
  deliverySearchAtom,
  isDeliveryFilterActiveAtomFamily,
  visibleDeliveryCountAtom,
} from '../state/delivery-atoms';
import { statusLabel } from '../utils/delivery-status';
import type { DeliveryFilter } from '../utils/delivery-utils';

function filterLabel(filter: DeliveryFilter): string {
  return filter === 'ALL' ? 'Semua' : statusLabel(filter);
}

/** Each chip watches only its own active flag and its own count. */
const StatusChip = memo(function StatusChip({
  filter,
}: {
  filter: DeliveryFilter;
}) {
  const active = useAtomValue(isDeliveryFilterActiveAtomFamily(filter));
  const count = useAtomValue(deliveryCountAtomFamily(filter));
  const setFilter = useSetAtom(deliveryFilterAtom);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => setFilter(filter)}
      className={`flex-row items-center gap-1.5 rounded-full border px-3 py-1.5 ${
        active ? 'border-foreground bg-secondary' : 'border-border bg-transparent'
      }`}>
      <Text
        size="xs"
        className={active ? 'font-medium text-foreground' : 'text-muted-foreground'}>
        {filterLabel(filter)}
      </Text>
      <Text size="xs" className="text-muted-foreground">
        {count}
      </Text>
    </Pressable>
  );
});

/** Only this line watches the result count, so filtering doesn't touch the rest. */
function ResultCount() {
  const visible = useAtomValue(visibleDeliveryCountAtom);
  const total = useAtomValue(deliveryCountAtom);

  return (
    <Text size="sm" className="text-muted-foreground">
      {visible} dari {total} pesanan
    </Text>
  );
}

/** Owns the query, so a keystroke re-renders the box and the queue — nothing else. */
function SearchBox() {
  const [query, setQuery] = useAtom(deliverySearchAtom);

  return (
    <Input className="min-w-48 max-w-80 flex-1">
      {/* Plain Icon rather than InputIcon: InputIcon crashes inside
          react-native-css when given an `as` component. */}
      <InputSlot className="pl-3">
        <Icon as={Search} size="sm" className="text-muted-foreground" />
      </InputSlot>
      <InputField
        placeholder="Cari no pesanan, nama, atau alamat"
        value={query}
        onChangeText={setQuery}
      />
    </Input>
  );
}

/** Layout only — no subscription, so the toolbar frame never re-renders. */
export function DeliveryToolbar() {
  return (
    <View className="gap-4 px-5 pb-3 pt-5">
      <View className="flex-row flex-wrap items-end justify-between gap-4">
        <View className="gap-1">
          <Heading size="xl" className="text-foreground">
            Delivery
          </Heading>
          <ResultCount />
        </View>

        <SearchBox />
      </View>

      <View className="flex-row flex-wrap gap-2">
        {DELIVERY_FILTERS.map((filter) => (
          <StatusChip key={filter} filter={filter} />
        ))}
      </View>
    </View>
  );
}
