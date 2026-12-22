/**
 * Counts whole seconds from now and reports each as it completes, up to the call of the function
 * it returns. Each wait is for the rest of the second by the clock, so a timer that comes late,
 * or an app that was in the background, does not put the count behind.
 */
export function countSeconds(report: (seconds: number) => void): () => void {
  const began = Date.now();
  let timer: ReturnType<typeof setTimeout>;
  const next = () => {
    timer = setTimeout(
      () => {
        report(Math.floor((Date.now() - began) / 1000));
        next();
      },
      1000 - ((Date.now() - began) % 1000),
    );
  };
  report(0);
  next();
  return () => clearTimeout(timer);
}
