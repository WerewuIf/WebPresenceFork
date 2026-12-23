// Create a platform dropdown with options
function createPlatformDropdown(label, options, manifestVersion) {
  const container = document.createElement("div");
  container.classList.add("setup-link-dropdown-container");

  const button = document.createElement("a");
  button.textContent = label;
  button.classList.add("setup-link", "setup-link-dropdown-toggle", "btn");
  container.appendChild(button);

  const dropdown = document.createElement("div");
  dropdown.classList.add("setup-dropdown");
  container.appendChild(dropdown);

  options.forEach((option) => {
    const dropdownLink = document.createElement("a");
    dropdownLink.href = option.url.replace(/{version}/g, manifestVersion);
    dropdownLink.textContent = option.label;
    dropdownLink.target = "_blank";
    dropdownLink.rel = "noopener noreferrer";
    dropdownLink.classList.add("setup-dropdown-item");
    dropdown.appendChild(dropdownLink);
  });

  // Toggle dropdown
  let leaveTimeout;

  const showDropdown = () => {
    clearTimeout(leaveTimeout);
    dropdown.classList.add("show");
  };

  const hideDropdown = () => {
    leaveTimeout = setTimeout(() => {
      dropdown.classList.remove("show");
    }, 100);
  };

  container.addEventListener("click", showDropdown);
  container.addEventListener("mouseleave", hideDropdown);
  dropdown.addEventListener("mouseenter", showDropdown);
  dropdown.addEventListener("mouseleave", hideDropdown);

  return container;
}

// Show host permission dialog
async function showHostPermissionDialog(appendBody, loadingOverlay) {
  if (loadingOverlay) loadingOverlay.remove();
  return new Promise((resolve) => {
    const wrapper = document.createElement("div");
    wrapper.id = "setupAlert";

    const dialog = document.createElement("div");
    dialog.className = "setup-dialog";

    const content = document.createElement("div");
    content.className = "setup-dialog-content";

    const contentHeader = document.createElement("h2");
    contentHeader.textContent = i18n.t("setup.permission.header");
    content.appendChild(contentHeader);

    const contentText = document.createElement("p");
    contentText.textContent = i18n.t("setup.permission.message");
    content.appendChild(contentText);

    const contentNote = document.createElement("p");
    contentNote.textContent = i18n.t("setup.permission.note");
    contentNote.classList.add("setup-note");
    content.appendChild(contentNote);

    const buttons = document.createElement("div");
    buttons.className = "setup-dialog-buttons";

    const grantButton = document.createElement("button");
    grantButton.id = "grantPermission";
    grantButton.textContent = i18n.t("setup.permission.grant");

    buttons.appendChild(grantButton);
    content.appendChild(buttons);
    dialog.appendChild(content);

    if (appendBody) wrapper.appendChild(dialog);
    const appendTarget = appendBody ? wrapper : dialog;
    const contentDiv = appendBody ? document.body : document.querySelector(".content");
    contentDiv.appendChild(appendTarget);

    document.documentElement.classList.add("setup-dialog-open", "permission");

    let requested = false;

    grantButton.addEventListener("click", async () => {
      if (requested) return;
      requested = true;

      try {
        const granted = await browser.permissions.request({
          origins: ["*://*/*"],
        });

        if (granted) {
          resolve(granted);
          if (!appendBody) window.close();
        }
      } catch (err) {
        console.error("Permission request failed:", err);
        resolve(false);
        if (!appendBody) window.close();
      } finally {
        if (appendBody) location.reload();
      }
    });
  });
}
