from django.contrib import admin

from .models import Payment, PaymentAttempt


class PaymentAttemptInline(admin.TabularInline):
    model = PaymentAttempt
    extra = 0
    readonly_fields = ["gateway", "order_id", "gateway_payment_id", "status", "amount", "error_message", "created_at"]
    can_delete = False


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ["invoice_number", "member", "amount", "method", "status", "paid_at"]
    list_filter = ["status", "method"]
    search_fields = ["invoice_number", "member__user__email", "transaction_reference"]
    readonly_fields = ["invoice_number", "created_at", "updated_at"]
    inlines = [PaymentAttemptInline]

    def has_delete_permission(self, request, obj=None):
        return False
