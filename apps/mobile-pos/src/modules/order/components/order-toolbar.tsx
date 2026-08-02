import { useAtom, useAtomValue } from 'jotai';
import { Search } from 'lucide-react-native';
import { View } from 'react-native';

import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Input, InputField, InputSlot } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import {
  catalogCountAtom,
  searchQueryAtom,
  visibleCountAtom,
} from '../state/order-atoms';
import { CategoryChips } from './category-chips';

/** Only this line watches the result count, so filtering doesn't touch the rest. */
function ResultCount() {
  const visibleCount = useAtomValue(visibleCountAtom);
  const catalogCount = useAtomValue(catalogCountAtom);

  return (
    <Text size="sm" className="text-muted-foreground">
      {visibleCount} dari {catalogCount} produk
    </Text>
  );
}

/** Owns the query, so a keystroke re-renders the box and the grid — nothing else. */
function SearchBox() {
  const [query, setQuery] = useAtom(searchQueryAtom);

  return (
    // Flexible rather than fixed, so it can't overflow the cart panel.
    <Input className="min-w-48 max-w-80 flex-1">
      {/* Plain Icon rather than InputIcon: InputIcon crashes inside
          react-native-css when given an `as` component. */}
      <InputSlot className="pl-3">
        <Icon as={Search} size="sm" className="text-muted-foreground" />
      </InputSlot>
      <InputField
        placeholder="Cari nama produk atau barcode"
        value={query}
        onChangeText={setQuery}
      />
    </Input>
  );
}

/** Layout only — no subscription, so the toolbar frame never re-renders. */
export function OrderToolbar() {
  return (
    <View className="gap-4 px-5 pb-3 pt-5">
      <View className="flex-row flex-wrap items-end justify-between gap-4">
        <View className="gap-1">
          <Heading size="xl" className="text-foreground">
            Order
          </Heading>
          <ResultCount />
        </View>

        <SearchBox />
      </View>

      <CategoryChips />
    </View>
  );
}
