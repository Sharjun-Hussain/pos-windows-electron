export default function SnapshotNotice({ savedAt, isOnline = true }) {
  let message;

  if (savedAt && isOnline) {
    message = `Couldn't refresh from the server — showing saved dashboard data · Last updated ${new Date(savedAt).toLocaleString()}. Pending offline sales are not included.`;
  } else if (savedAt) {
    message = `Saved dashboard data · Last updated ${new Date(savedAt).toLocaleString()}. Pending offline sales are not included.`;
  } else if (isOnline) {
    message = "Couldn't load dashboard data from the server. It will retry automatically.";
  } else {
    message = "No saved data for this branch and period. Connect to the internet to load it first.";
  }

  return (
    <output className="mb-3 block text-sm text-amber-700 dark:text-amber-400">
      {message}
    </output>
  );
}
