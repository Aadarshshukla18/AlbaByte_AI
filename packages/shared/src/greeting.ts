export type GreetingInfo = {
  greeting: string;
  heading: string;
};

export function getTimeBasedGreeting(date: Date = new Date()): GreetingInfo {
  const hour = date.getHours();

  if (hour >= 5 && hour < 12) {
    return {
      greeting: "GOOD MORNING",
      heading: "A fresh start, endless possibilities.",
    };
  }

  if (hour >= 12 && hour < 17) {
    return {
      greeting: "GOOD AFTERNOON",
      heading: "Let's make things happen.",
    };
  }

  if (hour >= 17 && hour < 21) {
    return {
      greeting: "GOOD EVENING",
      heading: "What's on your mind?",
    };
  }

  return {
    greeting: "GOOD NIGHT",
    heading: "Big ideas never sleep.",
  };
}
