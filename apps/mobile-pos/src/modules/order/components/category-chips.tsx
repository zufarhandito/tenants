import { useAtomValue, useSetAtom } from 'jotai';
import { memo } from 'react';
import { View } from 'react-native';

import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import {
  categoryFilterAtom,
  isFilterActiveAtomFamily,
  ORDER_FILTERS,
} from '../state/order-atoms';
import type { OrderFilter } from '../utils/order-utils';

/**
 * Each chip watches only its own active flag, so changing the filter re-renders
 * the two chips that actually changed rather than the whole row.
 */
const CategoryChip = memo(function CategoryChip({
  filter,
}: {
  filter: OrderFilter;
}) {
  const active = useAtomValue(isFilterActiveAtomFamily(filter));
  const setFilter = useSetAtom(categoryFilterAtom);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => setFilter(filter)}
      className={`rounded-full border px-3 py-1.5 ${
        active ? 'border-foreground bg-secondary' : 'border-border bg-transparent'
      }`}>
      <Text
        size="xs"
        className={
          active ? 'font-medium text-foreground' : 'text-muted-foreground'
        }>
        {filter}
      </Text>
    </Pressable>
  );
});

/** No subscription of its own — the chip row itself never re-renders. */
export function CategoryChips() {
  return (
    <View className="flex-row flex-wrap gap-2">
      {ORDER_FILTERS.map((filter) => (
        <CategoryChip key={filter} filter={filter} />
      ))}
    </View>
  );
}
