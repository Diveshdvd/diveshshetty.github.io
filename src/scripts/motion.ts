import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(ScrollTrigger);

const media = gsap.matchMedia();
media.add("(prefers-reduced-motion: no-preference)", () => {
  const desktop = window.matchMedia("(min-width:741px)").matches;
  const parallax = gsap.timeline({
    scrollTrigger: {
      trigger: ".hero",
      start: "top top",
      end: "bottom top",
      scrub: 0.55,
    },
  });
  parallax
    .to(".track", { rotation: desktop ? 78 : 34, ease: "none" }, 0)
    .to(".flash", { rotation: -130, scale: 0.66, ease: "none" }, 0)
    .to(
      ".sun",
      { yPercent: desktop ? 22 : 8, rotation: 14, scale: 0.84, ease: "none" },
      0,
    )
    .to(".model", { yPercent: desktop ? 10 : 3, ease: "none" }, 0)
    .to(".autograph", { yPercent: -28, ease: "none" }, 0);

  const story = document.querySelector(".story h2")!;
  // Wrap actual words, keeping links, emphasis and accessible text native.
  const original = story.innerHTML;
  for (const node of [...story.childNodes]) {
    if (node.nodeType !== Node.TEXT_NODE) continue;
    const tokens = (node.textContent ?? "").split(/(\s+)/);
    node.replaceWith(
      ...tokens.map((word) => {
        if (!word.trim()) return word;
        const part = document.createElement("span");
        part.style.display = "inline-block";
        part.textContent = word;
        return part;
      }),
    );
  }
  gsap.from(".story h2 > *", {
    color: "#908e89",
    y: 7,
    stagger: 0.13,
    ease: "power2.out",
    scrollTrigger: {
      trigger: story,
      start: "top 94%",
      end: "bottom 68%",
      scrub: 0.3,
    },
  });
  gsap.from(".cityscape", {
    clipPath: "inset(0 13% 0 13%)",
    scrollTrigger: {
      trigger: ".cityscape",
      start: "top 93%",
      end: "center 66%",
      scrub: 0.45,
    },
  });
  gsap.fromTo(
    ".cityscape img",
    { yPercent: -8 },
    {
      yPercent: 8,
      ease: "none",
      scrollTrigger: {
        trigger: ".cityscape",
        start: "top bottom",
        end: "bottom top",
        scrub: true,
      },
    },
  );

  // Only animate once a group enters. Deep links and keyboard jumps stay usable.
  for (const selector of [
    ".heading",
    ".build .info",
    ".entries article",
    ".invite",
  ]) {
    ScrollTrigger.batch(selector, {
      start: "top 94%",
      once: true,
      onEnter: (group) =>
        gsap.from(group, {
          y: desktop ? 36 : 16,
          opacity: 0.36,
          stagger: 0.09,
          duration: 0.82,
          ease: "power3.out",
          clearProps: "transform,opacity",
        }),
    });
  }
  for (const image of document.querySelectorAll(
    ".entries .visual, .build .frame",
  )) {
    gsap.from(image, {
      clipPath: "inset(0 0 100% 0)",
      duration: 0.9,
      ease: "power3.inOut",
      scrollTrigger: { trigger: image, start: "top 97%", once: true },
    });
  }
  document.fonts.ready.then(() => ScrollTrigger.refresh());
  return () => {
    story.innerHTML = original;
  };
});

media.add(
  "(prefers-reduced-motion: no-preference) and (hover:hover) and (pointer:fine) and (min-width: 741px)",
  () => {
    const controller = new AbortController();
    const { signal } = controller;
    const stage = document.querySelector<HTMLElement>(".stage")!;
    const aim = (selector: string, amount: number) => {
      const x = gsap.quickTo(selector, "x", {
        duration: 0.95,
        ease: "power3.out",
      });
      const y = gsap.quickTo(selector, "y", {
        duration: 0.95,
        ease: "power3.out",
      });
      return (u: number, v: number) => {
        x(u * amount);
        y(v * amount);
      };
    };
    const layers = [
      aim(".backdrop", -16),
      aim(".model", 6),
      aim(".autograph", 18),
    ];
    stage.addEventListener(
      "pointermove",
      (event) => {
        const r = stage.getBoundingClientRect();
        const u = (2 * (event.clientX - r.left)) / r.width - 1;
        const v = (2 * (event.clientY - r.top)) / r.height - 1;
        for (const update of layers) update(u, v);
      },
      { signal },
    );
    stage.addEventListener(
      "pointerleave",
      () => layers.forEach((update) => update(0, 0)),
      { signal },
    );
    for (const button of stage.querySelectorAll<HTMLElement>(".button")) {
      button.addEventListener(
        "pointermove",
        (event) => {
          const r = button.getBoundingClientRect();
          button.style.translate = `${(event.clientX - r.left - r.width / 2) * 0.1}px ${(event.clientY - r.top - r.height / 2) * 0.18}px`;
        },
        { signal },
      );
      button.addEventListener(
        "pointerleave",
        () => button.style.removeProperty("translate"),
        { signal },
      );
    }
    return () => {
      controller.abort();
      stage
        .querySelectorAll<HTMLElement>(".button")
        .forEach((el) => el.style.removeProperty("translate"));
    };
  },
);
