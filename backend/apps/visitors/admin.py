from django.contrib import admin

from .models import VisitorBooking, VisitorEnquiry, WalkInVisit


@admin.register(VisitorBooking)
class VisitorBookingAdmin(admin.ModelAdmin):
    list_display = ["reference", "full_name", "phone", "preferred_date", "time_slot", "status"]
    list_filter = ["status", "source"]
    search_fields = ["reference", "full_name", "phone"]
    readonly_fields = ["reference"]


@admin.register(VisitorEnquiry)
class VisitorEnquiryAdmin(admin.ModelAdmin):
    list_display = ["full_name", "phone", "source", "follow_up_status", "created_at"]
    list_filter = ["follow_up_status", "source"]


@admin.register(WalkInVisit)
class WalkInVisitAdmin(admin.ModelAdmin):
    list_display = ["full_name", "phone", "visit_date", "follow_up_status"]
    list_filter = ["follow_up_status"]
