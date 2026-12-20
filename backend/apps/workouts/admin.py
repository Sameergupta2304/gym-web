from django.contrib import admin

from .models import Exercise, WorkoutAssignment, WorkoutDay, WorkoutPlan


class ExerciseInline(admin.TabularInline):
    model = Exercise
    extra = 1


@admin.register(WorkoutDay)
class WorkoutDayAdmin(admin.ModelAdmin):
    inlines = [ExerciseInline]


@admin.register(WorkoutPlan)
class WorkoutPlanAdmin(admin.ModelAdmin):
    list_display = ["name", "trainer", "is_template", "is_active"]


@admin.register(WorkoutAssignment)
class WorkoutAssignmentAdmin(admin.ModelAdmin):
    list_display = ["member", "plan", "start_date", "end_date"]
    search_fields = ["member__user__email", "plan__name"]
