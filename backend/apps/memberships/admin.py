from django.contrib import admin

from .models import MemberSubscription, MembershipHistory, MembershipPlan


@admin.register(MembershipPlan)
class MembershipPlanAdmin(admin.ModelAdmin):
    list_display = ["name", "duration_days", "price", "is_active", "display_order"]
    list_filter = ["is_active"]
    search_fields = ["name"]


class MembershipHistoryInline(admin.TabularInline):
    model = MembershipHistory
    extra = 0
    readonly_fields = ["action", "from_status", "to_status", "note", "actor", "created_at"]
    can_delete = False


@admin.register(MemberSubscription)
class MemberSubscriptionAdmin(admin.ModelAdmin):
    list_display = ["member", "plan_name_snapshot", "status", "start_date", "end_date"]
    list_filter = ["status"]
    search_fields = ["member__user__email", "member__user__first_name", "plan_name_snapshot"]
    inlines = [MembershipHistoryInline]
