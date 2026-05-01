import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SubscriptionForm } from '@/src/components/SubscriptionForm';
import { useSubscriptions } from '@/src/store/subscriptions';
import { useSettings } from '@/src/store/settings';
import { getCatalogItem } from '@/src/lib/catalog';
import { scheduleForSubscription } from '@/src/lib/notifications';

export default function NewSubscriptionScreen() {
  const { catalogId } = useLocalSearchParams<{ catalogId?: string }>();
  const router = useRouter();
  const add = useSubscriptions((s) => s.add);
  const settings = useSettings((s) => s.settings);

  const catalogItem = catalogId ? getCatalogItem(catalogId) : undefined;

  return (
    <SubscriptionForm
      catalogItem={catalogItem}
      submitLabel="Kaydet"
      onSubmit={async (input) => {
        const id = await add(input);
        const created = useSubscriptions.getState().getById(id);
        if (created) {
          await scheduleForSubscription(created, settings);
        }
        router.back();
      }}
      onCancel={() => router.back()}
    />
  );
}
