from rest_framework import serializers

from .models import Payment, PaymentAttempt, PaymentMethod


class PaymentSerializer(serializers.ModelSerializer):
    plan_name = serializers.CharField(source="subscription.plan_name_snapshot", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id", "invoice_number", "amount", "currency", "method", "status",
            "transaction_reference", "plan_name", "paid_at", "created_at",
        ]


class AdminPaymentSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.user.display_name", read_only=True)
    member_email = serializers.CharField(source="member.user.email", read_only=True)
    plan_name = serializers.CharField(source="subscription.plan_name_snapshot", read_only=True, default="")
    recorded_by_name = serializers.CharField(source="recorded_by.display_name", read_only=True, default="")

    class Meta:
        model = Payment
        fields = [
            "id", "invoice_number", "member", "member_name", "member_email",
            "subscription", "plan_name", "amount", "currency", "method", "status",
            "gateway_reference", "transaction_reference", "notes", "recorded_by_name",
            "paid_at", "created_at", "updated_at",
        ]


class PaymentAttemptSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentAttempt
        fields = ["id", "gateway", "order_id", "gateway_payment_id", "status", "amount", "error_message", "created_at"]


class ManualPaymentSerializer(serializers.Serializer):
    member_id = serializers.IntegerField()
    subscription_id = serializers.IntegerField(required=False, allow_null=True)
    amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=1)
    method = serializers.ChoiceField(
        choices=[m for m in PaymentMethod.choices if m[0] != PaymentMethod.RAZORPAY]
    )
    transaction_reference = serializers.CharField(required=False, allow_blank=True, max_length=120)
    notes = serializers.CharField(required=False, allow_blank=True, max_length=300)
    activate_membership = serializers.BooleanField(default=False)

    def validate_member_id(self, value):
        from apps.members.models import MemberProfile

        if not MemberProfile.objects.filter(pk=value).exists():
            raise serializers.ValidationError("Member not found.")
        return value

    def validate(self, attrs):
        if attrs.get("subscription_id"):
            from apps.memberships.models import MemberSubscription

            sub = MemberSubscription.objects.filter(pk=attrs["subscription_id"]).first()
            if sub is None:
                raise serializers.ValidationError({"subscription_id": "Subscription not found."})
            if sub.member_id != attrs["member_id"]:
                raise serializers.ValidationError({"subscription_id": "Subscription does not belong to this member."})
        return attrs


class CreateOrderSerializer(serializers.Serializer):
    subscription_id = serializers.IntegerField()


class VerifyPaymentSerializer(serializers.Serializer):
    razorpay_order_id = serializers.CharField()
    razorpay_payment_id = serializers.CharField()
    razorpay_signature = serializers.CharField()


class RefundSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, max_length=300)
