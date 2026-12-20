"""Development-only seeding.

Creates the local administrator account and, with ``--demo``, a clearly
labelled demonstration dataset. It refuses to run when DEBUG is False and is
safe to run repeatedly.
"""
import shutil
from datetime import datetime, time, timedelta
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

ADMIN_USERNAME = "admin"
ADMIN_EMAIL = "admin@growup.local"
ADMIN_PASSWORD = "GrowUp@2026!"
DEMO_TAG = "[DEMO]"


class Command(BaseCommand):
    help = (
        "Create the development admin account (admin / GrowUp@2026!) and optionally "
        "seed demonstration data. Refuses to run when DEBUG=False."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--demo",
            action="store_true",
            help="Also seed demonstration plans, members, trainers, visitors, attendance, workouts, diet and announcements.",
        )

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError(
                "seed_demo_data is development-only. It refuses to run when DJANGO_DEBUG=False."
            )

        self._ensure_admin()
        if options["demo"]:
            with transaction.atomic():
                self._seed_demo()
        else:
            self.stdout.write("Tip: add --demo to populate demonstration data.")

    # ------------------------------------------------------------------ admin
    def _ensure_admin(self):
        User = get_user_model()
        admin = User.objects.filter(username=ADMIN_USERNAME).first()
        if admin is None:
            admin = User.objects.filter(email=ADMIN_EMAIL).first()
        created = admin is None
        if created:
            admin = User(username=ADMIN_USERNAME, email=ADMIN_EMAIL, first_name="Admin")
        if not admin.username and not User.objects.filter(username=ADMIN_USERNAME).exists():
            admin.username = ADMIN_USERNAME
        admin.email = admin.email or ADMIN_EMAIL
        admin.role = "admin"
        admin.status = "active"
        admin.is_active = True
        admin.is_staff = True
        admin.is_superuser = True
        if created:
            admin.set_password(ADMIN_PASSWORD)
        admin.save()

        if created:
            self.stdout.write(self.style.SUCCESS(
                f"Admin created: username '{ADMIN_USERNAME}' / password '{ADMIN_PASSWORD}'"
            ))
        else:
            self.stdout.write(self.style.SUCCESS(
                f"Admin '{admin.username or admin.email}' already exists - password left unchanged."
            ))

    # --------------------------------------------------------------- demo data
    def _copy_asset(self, filename: str, subdir: str) -> str | None:
        source = (
            settings.BASE_DIR.parent / "frontend" / "public" / "assets" / "images" / filename
        )
        if not source.exists():
            return None
        relative = f"demo/{subdir}/{filename}"
        destination = Path(settings.MEDIA_ROOT) / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        if not destination.exists():
            shutil.copyfile(source, destination)
        return relative

    def _seed_demo(self):
        from apps.attendance.models import Attendance
        from apps.core.models import Facility, GalleryImage
        from apps.members.models import MemberProfile
        from apps.memberships.models import MemberSubscription, MembershipPlan
        from apps.notifications.models import Announcement
        from apps.nutrition.models import DietAssignment, DietPlan, FoodItem, Meal
        from apps.payments.models import Payment, PaymentStatus
        from apps.trainers.models import TrainerProfile
        from apps.visitors.models import VisitorBooking, VisitorEnquiry, WalkInVisit
        from apps.workouts.models import Exercise, WorkoutAssignment, WorkoutDay, WorkoutPlan

        User = get_user_model()
        today = timezone.localdate()
        counts = {}
        demo_plans = []

        # Membership plans -------------------------------------------------
        plan_specs = [
            ("Monthly", 30, "1200.00", 1, ["Full gym floor access", "Locker room access", "Standard coaching support"]),
            ("Quarterly", 90, "3200.00", 2, ["Full gym floor access", "Locker room access", "Quarterly progress review"]),
            ("Annual", 365, "10000.00", 3, ["Full gym floor access", "Priority coaching support", "Complimentary guest passes"]),
        ]
        for name, days, price, order, benefits in plan_specs:
            plan, created = MembershipPlan.objects.get_or_create(
                name=name,
                defaults={
                    "description": f"{DEMO_TAG} Sample membership plan for local development.",
                    "duration_days": days,
                    "price": Decimal(price),
                    "benefits": benefits,
                    "is_active": True,
                    "display_order": order,
                },
            )
            if plan.description.startswith(DEMO_TAG):
                demo_plans.append(plan)
            counts["plans"] = counts.get("plans", 0) + int(created)

        # Trainers ----------------------------------------------------------
        trainer_specs = [
            ("Arjun Rathore", ["Strength", "Powerlifting"], "trainer-amar.jpg"),
            ("Ishita Nair", ["Mobility", "Functional training"], "trainer-ishita.jpg"),
            ("Kabir Sethi", ["Conditioning", "Fat loss"], "trainer-kabir.jpg"),
            ("Meera Kapoor", ["Strength", "Prehab"], "trainer-meera.jpg"),
        ]
        trainers = []
        for name, specialties, image in trainer_specs:
            trainer, created = TrainerProfile.objects.get_or_create(
                full_name=name,
                defaults={
                    "bio": f"{DEMO_TAG} Demonstration trainer profile. Replace with the gym's real coaching team.",
                    "specialties": specialties,
                    "is_active": True,
                },
            )
            if not trainer.photo:
                asset = self._copy_asset(image, "trainers")
                if asset:
                    trainer.photo.name = asset
                    trainer.save(update_fields=["photo"])
            trainers.append(trainer)
            counts["trainers"] = counts.get("trainers", 0) + int(created)

        # Members -----------------------------------------------------------
        member_specs = [
            ("Aarav", "Demo", "demo.aarav@growup.test", "+919000000101", "active"),
            ("Riya", "Demo", "demo.riya@growup.test", "+919000000102", "active"),
            ("Kabir", "Demo", "demo.kabir@growup.test", "+919000000103", "active"),
            ("Meera", "Demo", "demo.meera@growup.test", "+919000000104", "active"),
            ("Ishaan", "Demo", "demo.ishaan@growup.test", "+919000000105", "active"),
            ("Sana", "Demo", "demo.sana@growup.test", "+919000000106", "pending"),
            ("Vikram", "Demo", "demo.vikram@growup.test", "+919000000107", "active"),
            ("Nisha", "Demo", "demo.nisha@growup.test", "+919000000108", "active"),
        ]
        members = {}
        for first, last, email, phone, status in member_specs:
            user = User.objects.filter(email=email).first()
            if user is None:
                user = User(
                    email=email, first_name=first, last_name=last, phone=phone,
                    role="member", status=status,
                )
                user.set_unusable_password()
                if status in {"suspended", "rejected"}:
                    user.is_active = False
                user.save()
                MemberProfile.objects.create(
                    user=user,
                    source="demo_seed",
                    notes=f"{DEMO_TAG} Seeded demonstration account. Not a real person.",
                    approved_at=timezone.now() if status == "active" else None,
                )
                counts["members"] = counts.get("members", 0) + 1
            members[first] = user.member_profile

        # Subscriptions -----------------------------------------------------
        subscription_specs = [
            ("Aarav", "Monthly", "active", -10),
            ("Riya", "Quarterly", "active", -20),
            ("Kabir", "Monthly", "active", -5),
            ("Meera", "Monthly", "expired", -45),
            ("Vikram", "Monthly", "active", -15),
            ("Nisha", "Monthly", "pending", 0),
        ]
        subscriptions = {}
        for first, plan_name, status, start_offset in subscription_specs:
            plan = next((p for p in demo_plans if p.name == plan_name), None)
            if plan is None:
                continue
            member = members[first]
            existing = MemberSubscription.objects.filter(
                member=member, notes__startswith=DEMO_TAG
            ).first()
            if existing:
                subscriptions[first] = existing
                continue
            start = today + timedelta(days=start_offset)
            subscription = MemberSubscription.objects.create(
                member=member,
                plan=plan,
                status=status,
                start_date=start,
                end_date=start + timedelta(days=plan.duration_days),
                plan_name_snapshot=plan.name,
                price_snapshot=plan.price,
                duration_days_snapshot=plan.duration_days,
                notes=f"{DEMO_TAG} Seeded demonstration membership.",
                activated_at=timezone.now() if status in {"active", "expired"} else None,
            )
            subscriptions[first] = subscription
            counts["subscriptions"] = counts.get("subscriptions", 0) + 1

        # Pending payment record (never a fake successful transaction) -----
        nisha_sub = subscriptions.get("Nisha")
        if nisha_sub:
            Payment.objects.get_or_create(
                member=nisha_sub.member,
                notes=f"{DEMO_TAG} Pending demonstration payment - no money was received.",
                defaults={
                    "subscription": nisha_sub,
                    "amount": nisha_sub.price_snapshot,
                    "method": "cash",
                    "status": PaymentStatus.PENDING,
                },
            )

        # Attendance --------------------------------------------------------
        active_members = [
            members[name]
            for name in ("Aarav", "Riya", "Kabir", "Meera")
            if subscriptions.get(name) is not None
        ]
        for member_index, member in enumerate(active_members):
            for offset in (0, 1, 2, 4, 6, 8):
                day = today - timedelta(days=offset)
                if Attendance.objects.filter(member=member, check_in__date=day).exists():
                    continue
                check_in = timezone.make_aware(
                    datetime.combine(day, time(7 + member_index, 30))
                )
                Attendance.objects.create(
                    member=member,
                    check_in=check_in,
                    check_out=check_in + timedelta(minutes=65),
                    source="manual",
                    notes=f"{DEMO_TAG} Seeded attendance.",
                )
                counts["attendance"] = counts.get("attendance", 0) + 1

        # Visitors ----------------------------------------------------------
        booking_specs = [
            ("Demo Visitor One", "+919000000201", "pending", 1, "06:00 - 08:00"),
            ("Demo Visitor Two", "+919000000202", "confirmed", 0, "18:00 - 20:00"),
            ("Demo Visitor Three", "+919000000203", "completed", -1, "08:00 - 10:00"),
            ("Demo Visitor Four", "+919000000204", "cancelled", 2, "16:00 - 18:00"),
        ]
        for name, phone, status, offset, slot in booking_specs:
            _, created = VisitorBooking.objects.get_or_create(
                full_name=name,
                phone=phone,
                defaults={
                    "email": f"{name.split()[-1].lower()}@growup.test",
                    "preferred_date": today + timedelta(days=offset),
                    "time_slot": slot,
                    "fitness_goal": "General fitness",
                    "notes": f"{DEMO_TAG} Seeded trial booking.",
                    "consent_contact": True,
                    "status": status,
                    "source": "website",
                },
            )
            counts["bookings"] = counts.get("bookings", 0) + int(created)

        walkin_specs = [
            ("Demo Walk-in One", "+919000000205", "Tour and membership enquiry"),
            ("Demo Walk-in Two", "+919000000206", "Trial session"),
        ]
        for name, phone, purpose in walkin_specs:
            _, created = WalkInVisit.objects.get_or_create(
                full_name=name,
                phone=phone,
                defaults={
                    "visit_date": today,
                    "purpose": purpose,
                    "enquiry_notes": f"{DEMO_TAG} Seeded walk-in.",
                    "follow_up_status": "new",
                },
            )
            counts["walkins"] = counts.get("walkins", 0) + int(created)

        enquiry_specs = [
            ("Demo Enquiry One", "+919000000207", "Do you offer evening batches?"),
            ("Demo Enquiry Two", "+919000000208", "I would like to book a trial."),
        ]
        for name, phone, message in enquiry_specs:
            _, created = VisitorEnquiry.objects.get_or_create(
                full_name=name,
                phone=phone,
                defaults={"message": message, "source": "website", "internal_notes": f"{DEMO_TAG} Seeded enquiry."},
            )
            counts["enquiries"] = counts.get("enquiries", 0) + int(created)

        # Workout plans -----------------------------------------------------
        workout_specs = [
            (
                "Demo Strength Foundations",
                [
                    ("Push", [("Bench press", 4, "8", 90), ("Overhead press", 3, "10", 90), ("Lateral raise", 3, "12", 60)]),
                    ("Pull", [("Deadlift", 3, "5", 120), ("Lat pulldown", 3, "10", 75), ("Dumbbell row", 3, "10", 60)]),
                    ("Legs", [("Back squat", 4, "6", 120), ("Romanian deadlift", 3, "8", 90), ("Walking lunge", 3, "12", 60)]),
                ],
                ["Aarav", "Riya"],
            ),
            (
                "Demo Conditioning Circuit",
                [
                    ("Metcon A", [("Rowing intervals", 5, "2 min", 60), ("Kettlebell swing", 4, "15", 45), ("Battle ropes", 4, "30 sec", 45)]),
                    ("Metcon B", [("Sled push", 5, "20 m", 90), ("Box jumps", 4, "10", 60), ("Farmer carry", 3, "40 m", 60)]),
                ],
                ["Kabir"],
            ),
        ]
        for name, days, member_names in workout_specs:
            plan, created = WorkoutPlan.objects.get_or_create(
                name=name,
                defaults={
                    "description": f"{DEMO_TAG} Demonstration training template.",
                    "trainer": trainers[0],
                    "is_template": True,
                    "is_active": True,
                },
            )
            if created:
                counts["workout_plans"] = counts.get("workout_plans", 0) + 1
                for day_index, (label, exercises) in enumerate(days, start=1):
                    day = WorkoutDay.objects.create(plan=plan, day_number=day_index, label=label)
                    Exercise.objects.bulk_create([
                        Exercise(day=day, name=ex_name, sets=sets, reps=reps, rest_seconds=rest, order=order)
                        for order, (ex_name, sets, reps, rest) in enumerate(exercises)
                    ])
            for member_name in member_names:
                WorkoutAssignment.objects.get_or_create(
                    member=members[member_name],
                    plan=plan,
                    defaults={"start_date": today - timedelta(days=7), "notes": f"{DEMO_TAG} Seeded assignment."},
                )

        # Diet plans --------------------------------------------------------
        diet_specs = [
            (
                "Demo Balanced Day",
                [
                    ("Breakfast", "08:00", [("Oats", "60 g"), ("Eggs", "2"), ("Banana", "1")]),
                    ("Lunch", "13:00", [("Rice", "1 cup"), ("Dal", "1 bowl"), ("Mixed vegetables", "1 bowl")]),
                    ("Snack", "17:00", [("Greek yoghurt", "150 g"), ("Almonds", "15 g")]),
                    ("Dinner", "20:00", [("Roti", "2"), ("Grilled chicken / paneer", "150 g")]),
                ],
                ["Aarav", "Riya"],
            ),
            (
                "Demo High Protein",
                [
                    ("Breakfast", "07:30", [("Egg whites", "4"), ("Toast", "2 slices")]),
                    ("Lunch", "13:00", [("Chicken / tofu", "180 g"), ("Quinoa", "1 cup")]),
                    ("Post-workout", "18:00", [("Whey or plant protein", "1 scoop")]),
                    ("Dinner", "20:30", [("Fish / paneer", "150 g"), ("Salad", "Large bowl")]),
                ],
                ["Kabir"],
            ),
        ]
        for name, meals, member_names in diet_specs:
            plan, created = DietPlan.objects.get_or_create(
                name=name,
                defaults={
                    "description": f"{DEMO_TAG} Demonstration meal template.",
                    "notes": f"{DEMO_TAG} General fitness guidance only - not medical advice.",
                    "is_template": True,
                    "is_active": True,
                },
            )
            if created:
                counts["diet_plans"] = counts.get("diet_plans", 0) + 1
                for meal_index, (meal_name, meal_time, items) in enumerate(meals):
                    meal = Meal.objects.create(plan=plan, name=meal_name, time=meal_time, order=meal_index)
                    FoodItem.objects.bulk_create([
                        FoodItem(meal=meal, name=item_name, portion=portion, order=item_order)
                        for item_order, (item_name, portion) in enumerate(items)
                    ])
            for member_name in member_names:
                DietAssignment.objects.get_or_create(
                    member=members[member_name],
                    plan=plan,
                    defaults={"start_date": today - timedelta(days=5), "notes": f"{DEMO_TAG} Seeded assignment."},
                )

        # Facilities and gallery -------------------------------------------
        facility_specs = [
            ("Free Weights", "Dumbbells, barbells and racks for serious strength work.", "facility-weights.jpg"),
            ("Cardio Zone", "Machines and open space for conditioning sessions.", "facility-machines.jpg"),
            ("Main Training Floor", "The heart of the club - open floor for coached sessions.", "facility-floor.jpg"),
            ("Power Rack Area", "Squat racks and platforms for heavy compound lifts.", "facility-rack.jpg"),
        ]
        for order, (name, description, image) in enumerate(facility_specs):
            facility, created = Facility.objects.get_or_create(
                name=name,
                defaults={
                    "description": f"{DEMO_TAG} {description}",
                    "display_order": order,
                    "is_active": True,
                },
            )
            if not facility.image:
                asset = self._copy_asset(image, "facilities")
                if asset:
                    facility.image.name = asset
                    facility.save(update_fields=["image"])
            counts["facilities"] = counts.get("facilities", 0) + int(created)

        for index in range(1, 7):
            caption = f"{DEMO_TAG} Gallery image {index}"
            asset = self._copy_asset(f"gallery-{index}.jpg", "gallery")
            if not asset:
                continue
            gallery, created = GalleryImage.objects.get_or_create(
                caption=caption,
                defaults={"image": asset, "display_order": index, "is_active": True},
            )
            counts["gallery"] = counts.get("gallery", 0) + int(created)

        # Announcements -----------------------------------------------------
        announcement_specs = [
            ("[Demo] New strength equipment arrives", "Our strength floor has been upgraded. Ask the team for a tour.", "members"),
            ("[Demo] Holiday opening hours", "Opening hours will be shorter this weekend. Check the contact page.", "all"),
            ("[Demo] Member of the month", "Congratulations to this month's most consistent member.", "members"),
        ]
        for title, message, audience in announcement_specs:
            _, created = Announcement.objects.get_or_create(
                title=title,
                defaults={
                    "message": message,
                    "audience": audience,
                    "publish_at": timezone.now() - timedelta(days=1),
                    "is_active": True,
                },
            )
            counts["announcements"] = counts.get("announcements", 0) + int(created)

        summary = ", ".join(f"{key}={value}" for key, value in sorted(counts.items()))
        self.stdout.write(self.style.SUCCESS(f"Demo data ready (new records this run): {summary}"))
        self.stdout.write(self.style.WARNING(
            "All demo records are labelled [DEMO] and are for local development only. "
            "No successful payments or gateway transactions were created."
        ))
