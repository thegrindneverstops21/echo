import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

export function useReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let current = true;
    const change = AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => {
      current = false;
      setReduced(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (current) setReduced(value);
    }, () => undefined);
    return () => {
      current = false;
      change.remove();
    };
  }, []);
  return reduced;
}
