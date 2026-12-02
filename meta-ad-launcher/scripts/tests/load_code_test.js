ok("Code.gs loads, menu functions and the two sheet triggers exist", ["onOpen","setupSheet","setMetaAccess","refreshLists","readExampleAds","checkTicked","createTicked","onEdit","onSelectionChange","runRequests","requestsSwitch"].map(function (n) { return typeof this[n]; }, this), ["function","function","function","function","function","function","function","function","function","function","function"]);
var MENU = [], MENU_BEFORE = UI.createMenu;
UI.createMenu = function (name) { MENU.push(name); var m = { addItem: function (label, fn) { MENU.push(label + " → " + fn); return m; }, addSeparator: function () { MENU.push("—"); return m; }, addToUi: function () {} }; return m; };
onOpen();
ok("the menu is \"Ad launcher\" with its seven items, each pointing at a function that exists", [MENU, MENU.filter(function (x) { return / → /.test(x); }).every(function (x) { return typeof this[x.split(" → ")[1]] === "function"; }, this)],
  [["Ad launcher", "Check ticked rows → checkTicked", "Create ticked ads (paused) → createTicked", "—", "Refresh lists from Meta → refreshLists", "Read example ads from Meta… → readExampleAds",
    "Requests from other tools… → requestsSwitch", "Set Meta access… → setMetaAccess", "Set up the sheet → setupSheet"], true]);
UI.createMenu = MENU_BEFORE;
