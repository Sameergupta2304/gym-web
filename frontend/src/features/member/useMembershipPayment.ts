import { useMutation, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api";
import { openCheckout, loadRazorpay } from "@/lib/razorpay";

interface OrderResponse {
  payment_id: number;
  order_id: string;
  amount: number;
  currency: string;
  key_id: string;
  invoice_number: string;
  subscription_id: number;
  prefill: { name: string; email: string; contact: string };
}

export function usePaySubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (subscriptionId: number) => {
      const order = await api.post<OrderResponse>("/payments/create-order/", {
        subscription_id: subscriptionId,
      });
      const loaded = await loadRazorpay();
      if (!loaded) throw new Error("Could not load the payment window. Check your connection.");
      const checkout = await openCheckout({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        order_id: order.order_id,
        name: "GROW UP",
        description: `Membership payment · ${order.invoice_number}`,
        prefill: order.prefill,
        theme: { color: "#C6F36B" },
      });
      return api.post<{ detail: string; status: string }>("/payments/verify/", {
        razorpay_order_id: checkout.razorpay_order_id,
        razorpay_payment_id: checkout.razorpay_payment_id,
        razorpay_signature: checkout.razorpay_signature,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-membership"] });
      queryClient.invalidateQueries({ queryKey: ["member-overview"] });
      queryClient.invalidateQueries({ queryKey: ["my-payments"] });
    },
  });
}
