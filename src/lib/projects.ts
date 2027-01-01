export const projects = [
  {
    slug: "worldscope",
    name: "WorldScope",
    tag: "Global exploration",
    stack: "TypeScript · D3 Geo · Canvas · Public APIs",
    description:
      "Explore the world. Understand what is happening. Compare economies, track changes in forest cover and see where earthquakes struck this week.",
    problem:
      "How do you put a city’s air quality, a country’s economy and a week of earthquakes on one map without mixing up places or dates?",
    path: ["Collect", "Match", "Project", "Compare", "Explore"],
    decisions: [
      [
        "Give each number a place and a date",
        "The globe colours entire countries using a single year of World Bank data. A separate forecast names the city it covers. Earthquakes have their own time window and a point for each epicentre. Moving the year slider only changes the historical figures.",
      ],
      [
        "Keep comparisons fair",
        "I join the map to country records by code. Both lines on a comparison chart share a scale, and a missing observation leaves a gap. Try comparing India and Brazil, then switch from population to the share of land covered by forests.",
      ],
      [
        "Keep the atlas usable when a feed fails",
        "I package the map and annual series with the app. The browser requests weather, air quality and seismic activity separately. A failed request leaves the other views available, and a dated earthquake snapshot can stand in for the latest feed.",
      ],
    ],
    limit:
      "National figures hide local differences. GDP per person uses current US dollars, so inflation and exchange rates affect comparisons. City forecasts are model estimates. A future version could add regional figures where consistent boundaries and data exist.",
    alt: "WorldScope showing a population globe, India’s country profile and an interactive historical trend",
  },
  {
    slug: "api-studio",
    name: "API Studio",
    tag: "HTTP client",
    stack: "TypeScript · Fetch API · Web Storage",
    description:
      "Send a real HTTP request, inspect the status, headers and JSON response, then save a reusable request in your browser.",
    problem:
      "A failed request and an HTTP error look similar in many interfaces. A 404 means a server answered. A browser policy failure can leave the client with no readable response at all. I wanted that distinction to be obvious.",
    path: ["Template", "Resolve", "Fetch", "Inspect", "History"],
    decisions: [
      [
        "Resolve at send time",
        "A base URL variable lets the same path point to different environments. The client validates the address, header lines and JSON body before opening a connection.",
      ],
      [
        "Show what came back",
        "Fetch exposes the status, readable headers and body even for an HTTP error. The response viewer indents valid JSON and keeps a plain text view. It displays markup as text so a returned document cannot run inside the tool.",
      ],
      [
        "Keep storage explicit",
        "History holds recent requests in memory until the page closes or reloads. Only requests saved by hand enter local storage. Header values and environment settings stay out of saved collections.",
      ],
    ],
    limit:
      "Browser CORS, mixed content rules and restricted headers still apply. Responses are limited to a 1 MB preview and a 30 second timeout. The client omits credentials and has no proxy. A future version could compare two responses side by side.",
    alt: "API Studio showing a GET request for the project catalogue and the formatted JSON response",
  },
  {
    slug: "paperpilot",
    name: "PaperPilot",
    tag: "Document workspace",
    stack:
      "Astro · TypeScript · PDF.js · pdf-lib · Canvas · Web Workers · Tesseract.js · JSZip",
    description:
      "A privacy-first, all-in-one document processing workspace. Merge, edit, convert, compress, organise and transform PDFs and images directly in your browser.",
    problem:
      "Why should a simple task like splitting a bank statement require sending someone else the entire document?",
    path: ["Choose", "Preview", "Configure", "Process", "Download"],
    decisions: [
      [
        "One workspace",
        "Arrange pages by dragging their previews, mark up a PDF, or turn a stack of scans into a searchable document. Review results and download individual files or a ZIP.",
      ],
      [
        "Local processing",
        "PDF.js renders previews from memory. Dedicated workers run page operations, PDF encryption and text recognition. The browser loads the engines, fonts and language files from this site.",
      ],
      [
        "Privacy by design",
        "Your documents stay on your device. PaperPilot processes your files locally in your browser. The offline cache holds application assets. Clear the workspace to release your files and results.",
      ],
    ],
    limit:
      "Scans need OCR before text extraction. Office conversions preserve basic content and can lose complex layouts. Raster exports replace text and forms with pixels. Memory limits depend on your browser and device.",
    alt: "PaperPilot workspace with local PDF, image and scanning tools",
  },
] as const;
export const projectLink = (slug: string) => "/engineering/" + slug + "/";
