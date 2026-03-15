(function() {
	"use strict";

	function DataLoader() {
		this.EventDispatcher_constructor();
		this.request = new XMLHttpRequest();
		this.request.addEventListener("load", this.loadHandler.bind(this));
	};

	var p = createjs.extend(DataLoader, createjs.EventDispatcher);

	p.loadHandler = function(event) {
		this.dispatchEvent("loaded");
	};

	p.getData = function() {
		return this.request.responseText;
	};

	p.load = function(url) {
		this.request.open("GET", url, true);
		this.request.send();
	};

	window.DataLoader = createjs.promote(DataLoader, "EventDispatcher");
}());