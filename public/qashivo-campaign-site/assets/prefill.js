(function () {
  var form = document.getElementById("walkthrough-form");
  if (!form) return;
  var params = new URLSearchParams(window.location.search);
  ["name", "email", "company"].forEach(function (key) {
    var value = (params.get(key) || "").trim();
    params.delete(key);
    var input = form.elements[key];
    if (!value || !input || input.value) return;
    input.value = value.slice(0, input.maxLength > 0 ? input.maxLength : value.length);
  });
  var query = params.toString();
  history.replaceState(null, "", window.location.pathname + (query ? "?" + query : "") + window.location.hash);
})();
