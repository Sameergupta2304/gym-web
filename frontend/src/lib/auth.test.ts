import { describe, expect, it } from "vitest";

import { homeForUser } from "./auth";
import type { User } from "./types";

const base: User = {
  id: 1,
  email: "user@example.com",
  phone: "",
  first_name: "",
  last_name: "",
  full_name: "",
  role: "member",
  status: "active",
};

describe("homeForUser", () => {
  it("sends administrators to the admin dashboard", () => {
    expect(homeForUser({ ...base, role: "admin" })).toBe("/admin/dashboard");
  });

  it("sends receptionists to the front desk", () => {
    expect(homeForUser({ ...base, role: "receptionist" })).toBe("/reception/dashboard");
  });

  it("sends trainers to the workout builder", () => {
    expect(homeForUser({ ...base, role: "trainer" })).toBe("/admin/workouts");
  });

  it("sends approved members to their dashboard", () => {
    expect(homeForUser(base)).toBe("/member/dashboard");
  });

  it("sends pending members to the pending page", () => {
    expect(homeForUser({ ...base, status: "pending" })).toBe("/pending");
  });

  it("sends anonymous visitors to login", () => {
    expect(homeForUser(null)).toBe("/login");
  });
});
