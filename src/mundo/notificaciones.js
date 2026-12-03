export function countUnreadWorldEvents(feed, readThroughId, userId, region) {
  const readThrough = Number(readThroughId);
  return (Array.isArray(feed) ? feed : []).filter((event) => {
    const id = Number(event?.i);
    if (!Number.isFinite(id) || id <= readThrough) return false;

    const mentionsPlayer = userId != null && Array.isArray(event.ids) &&
      event.ids.some((id) => String(id) === String(userId));
    return mentionsPlayer || Number(event.imp) >= 6 ||
      (Boolean(region) && event.reg === region && Number(event.imp) >= 5);
  }).length;
}
