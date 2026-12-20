/**
 * Local, optimised gym imagery shipped with the frontend.
 * Sources and licences are documented in IMAGE_CREDITS.md.
 */
export const IMAGES = {
  hero: "/assets/images/hero-gym.jpg",
  about: "/assets/images/about-gym.jpg",
  membership: "/assets/images/membership-cta.jpg",
  login: "/assets/images/login-gym.jpg",
  training: "/assets/images/training-strength.jpg",
  placeholder: "/assets/images/placeholder-gym.svg",
  facilities: {
    weights: "/assets/images/facility-weights.jpg",
    floor: "/assets/images/facility-floor.jpg",
    machines: "/assets/images/facility-machines.jpg",
    rack: "/assets/images/facility-rack.jpg",
  },
  trainers: [
    "/assets/images/trainer-arjun.jpg",
    "/assets/images/trainer-ishita.jpg",
    "/assets/images/trainer-kabir.jpg",
    "/assets/images/trainer-meera.jpg",
  ],
  gallery: [
    "/assets/images/gallery-1.jpg",
    "/assets/images/gallery-2.jpg",
    "/assets/images/gallery-3.jpg",
    "/assets/images/gallery-4.jpg",
    "/assets/images/gallery-5.jpg",
    "/assets/images/gallery-6.jpg",
  ],
} as const;

export function trainerImage(index: number): string {
  return IMAGES.trainers[index % IMAGES.trainers.length];
}
