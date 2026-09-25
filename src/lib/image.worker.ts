/* Decoding a phone photograph and scaling it down is tens of milliseconds of
   solid work — on the main thread that is dropped frames in the middle of a
   scroll. Here it costs the scroll nothing. */
import { resize, type ResizeJob } from './imageCore';

/* typed by hand: the project compiles against the DOM lib, and pulling the
   webworker lib into the same program makes the two declare `self` twice */
const scope = self as unknown as {
  onmessage: ((e: MessageEvent<{ id: number; job: ResizeJob }>) => void) | null;
  postMessage: (msg: unknown) => void;
};

scope.onmessage = async (e) => {
  const { id, job } = e.data;
  try {
    scope.postMessage({ id, result: await resize(job) });
  } catch (err) {
    scope.postMessage({ id, error: String(err) });
  }
};
