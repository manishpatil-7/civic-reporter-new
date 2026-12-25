/**
 * Civic Reporter Reusable Motion System
 * Standardized easing: cubic-bezier(0.2, 0, 0, 1)
 * Keeps motion crisp, GPU-composited (transform + opacity), and distraction-free.
 */

export const CIVIC_EASE = [0.2, 0, 0, 1];

export const TIMINGS = {
  page: 0.25,       // 220–280ms
  entrance: 0.22,   // 200–250ms
  button: 0.15,     // 150ms
  card: 0.2,        // 180–220ms
  modal: 0.25,      // 250ms
  dropdown: 0.18,   // 180ms
  image: 0.2,       // 200ms
  stagger: 0.035,   // 30–40ms sequential delay
};

export const pageTransition = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: TIMINGS.page, ease: CIVIC_EASE },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.18, ease: CIVIC_EASE },
  },
};

export const fadeUpItem = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: TIMINGS.entrance, ease: CIVIC_EASE },
  },
};

export const staggerContainer = (staggerDelay = TIMINGS.stagger) => ({
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: staggerDelay,
    },
  },
});

export const tabPanelTransition = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: TIMINGS.entrance, ease: CIVIC_EASE },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.16, ease: CIVIC_EASE },
  },
};

export const dropdownMotion = {
  initial: { opacity: 0, y: -6, scale: 0.98 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: TIMINGS.dropdown, ease: CIVIC_EASE },
  },
  exit: {
    opacity: 0,
    y: -6,
    scale: 0.98,
    transition: { duration: 0.14, ease: CIVIC_EASE },
  },
};

export const modalBackdropMotion = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: { duration: TIMINGS.modal, ease: CIVIC_EASE },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.18, ease: CIVIC_EASE },
  },
};

export const modalDialogMotion = {
  initial: { opacity: 0, scale: 0.97, y: 10 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: TIMINGS.modal, ease: CIVIC_EASE },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: 8,
    transition: { duration: 0.18, ease: CIVIC_EASE },
  },
};

export const accordionMotion = {
  initial: { height: 0, opacity: 0 },
  animate: {
    height: 'auto',
    opacity: 1,
    transition: { duration: TIMINGS.entrance, ease: CIVIC_EASE },
  },
  exit: {
    height: 0,
    opacity: 0,
    transition: { duration: 0.16, ease: CIVIC_EASE },
  },
};

export const buttonFeedback = {
  whileHover: { y: -1, transition: { duration: TIMINGS.button, ease: CIVIC_EASE } },
  whileTap: { scale: 0.98, transition: { duration: 0.1, ease: CIVIC_EASE } },
};

export const cardHover = {
  whileHover: {
    y: -2,
    transition: { duration: TIMINGS.card, ease: CIVIC_EASE },
  },
};
