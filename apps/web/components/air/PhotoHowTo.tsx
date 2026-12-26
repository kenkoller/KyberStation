/** How to get what the preview promises onto a real photo. */
export function PhotoHowTo({ blast, open }: { blast: boolean; open?: boolean }) {
  return (
    <details open={open} className="rounded border border-border-subtle bg-bg-surface text-ui-sm text-text-secondary">
      <summary data-help="air-photo" className="min-h-[28px] cursor-pointer px-3 py-1.5 text-text-primary phone:min-h-[44px] phone:py-3">How to take the photo</summary>
      <div className="space-y-2 border-t border-border-subtle px-3 py-2">
        <p>To the eye this is only a flicker. A camera sees the word when it keeps looking for the whole swing. You need a dark place and a camera that can do a long exposure.</p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Put the camera on something firm. Start with an exposure of 2 seconds, ISO 100 and f/8, and focus by hand on where you stand. On a phone, use a mode or an app for light trails.</li>
          <li>Face the camera. Turn the saber on, lean it out to your right and hold it still for a moment. The blade is dark.</li>
          <li>Press the camera’s button, by timer or remote if you can. {blast && 'Press the blast button on your saber, the one that blocks shots. '}Swing over to your left in one smooth move of about half a second, with your hands in one place, and stop.</li>
          {blast && <li>The blade is dark again. Press blast for the next one.</li>}
          <li>Too bright? Use f/11 or f/16. Too dark? Use ISO 200 or 400. If it reads backwards, turn on Mirror.</li>
        </ol>
      </div>
    </details>
  );
}
