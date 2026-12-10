const $ = (id) => document.getElementById(id);
const defaults = { instructor: "AAAAAAAAAAAAAA", course: "AAAA", comment: "The instructor teaches clearly and treats students with respect.", autoSubmit: true };

chrome.storage.local.get(Object.keys(defaults)).then(s => {
  const v = { ...defaults, ...s };
  $("instructor").value = v.instructor; $("course").value = v.course;
  $("comment").value = v.comment; $("autoSubmit").checked = v.autoSubmit;
});

$("start").onclick = async () => {
  const instructor = $("instructor").value.toUpperCase(), course = $("course").value.toUpperCase();
  if (!/^[A-D]{14}$/.test(instructor)) return $("msg").textContent = "Instructor needs exactly 14 letters from A-D.";
  if (!/^[A-D]{4}$/.test(course)) return $("msg").textContent = "Course needs exactly 4 letters from A-D.";
  await chrome.storage.local.set({ instructor, course, comment: $("comment").value, autoSubmit: $("autoSubmit").checked, running: true, attempts: 0, clicks: 0, idle: 0, total: 0, log: [] });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  chrome.tabs.reload(tab.id);
  window.close();
};
$("stop").onclick = async () => { await chrome.storage.local.set({ running: false }); $("msg").textContent = "Stopped."; };
