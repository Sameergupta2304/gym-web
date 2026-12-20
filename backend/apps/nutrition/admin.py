from django.contrib import admin

from .models import DietAssignment, DietPlan, FoodItem, Meal


class FoodItemInline(admin.TabularInline):
    model = FoodItem
    extra = 1


@admin.register(Meal)
class MealAdmin(admin.ModelAdmin):
    inlines = [FoodItemInline]


@admin.register(DietPlan)
class DietPlanAdmin(admin.ModelAdmin):
    list_display = ["name", "is_template", "is_active"]


@admin.register(DietAssignment)
class DietAssignmentAdmin(admin.ModelAdmin):
    list_display = ["member", "plan", "start_date", "end_date"]
    search_fields = ["member__user__email", "plan__name"]
