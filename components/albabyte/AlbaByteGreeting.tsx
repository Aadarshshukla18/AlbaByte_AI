"use client";

import React, { useState, useEffect } from "react";
import { getTimeBasedGreeting, GreetingInfo } from "@albabyte/shared";

export default function AlbaByteGreeting() {
  const [greeting, setGreeting] = useState<GreetingInfo>(() => getTimeBasedGreeting());

  useEffect(() => {
    const update = () => {
      const next = getTimeBasedGreeting();
      setGreeting((prev) =>
        prev.greeting === next.greeting && prev.heading === next.heading ? prev : next
      );
    };
    update();
    const interval = setInterval(update, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-8 max-w-xl mx-auto select-none animate-fadeIn">
      <div className="text-[12px] font-bold tracking-[0.24em] text-cyan-400/90 uppercase mb-3">
        {greeting.greeting}
      </div>
      <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-100 to-slate-400">
        {greeting.heading}
      </h1>
      <p className="mt-4 text-xs sm:text-sm text-slate-400 max-w-md font-normal leading-relaxed">
        Ask questions, brainstorm concepts, analyze documents, write code, or automate your workflow.
      </p>
    </div>
  );
}
