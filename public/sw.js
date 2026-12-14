// Only shows push notifications and opens the app on them: nothing is cached,
// because prices and stock must always come from the server.
self.addEventListener("push", (event) => {
  const data = event.data?.json();
  if (!data) return;
  event.waitUntil(
    self.registration.showNotification("WasteNot", {
      body: data.body,
      icon: "/icons/192.png",
      data: { href: data.href },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data?.href ?? "/notifications"));
});
