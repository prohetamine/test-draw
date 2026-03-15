(function() {

	"use strict";

	function ImageModel() {
		this.EventDispatcher_constructor();

		this.PType = {
			STYLE:        1,
			LINE_START:   2,
			LINE_PART:    3,
			LINE_END:     4,
			CURVES:       5,
			TEXT:         6
		};

		this.bgColor = null;
		this.instructionsList = null;
		
	};

	var p = createjs.extend(ImageModel, createjs.EventDispatcher);

	p.decodeColorRGB = function(char) {
		if (char == "0") return null;
		var t = String(char.charCodeAt(0));
		return "#" + this.decodeColorPart(t.charAt(0))
		           + this.decodeColorPart(t.charAt(1))
		           + this.decodeColorPart(t.charAt(2));
	};

	p.decodeColorPart = function(i) {
		switch (i) {
			case "1": return "00";
			case "2": return "40";
			case "3": return "80";
			case "4": return "C4";
			case "5": return "FF";
		}
		return "00";
	};

	p.parseRawData = function(data) {
		console.log("parseRawData", data.length, "bytes");
		
		var list = data.split("&");
		var params = {};
		list.forEach(function(val, indx, arr) {
			var pair = val.split("=", 2);
			if (pair.length == 2) params[pair[0]] = pair[1];
		});
		//console.log("params", params);

		this.bgColor = "#"
			+ this.decodeColorPart(params.b.charAt(0))
		    + this.decodeColorPart(params.b.charAt(1))
		    + this.decodeColorPart(params.b.charAt(2)); 
		console.log("bgColor", this.bgColor);

		var acts = params.d.split(String.fromCharCode(1));
		console.log("actions count", acts.length);

		this.instructionsList = [];

		for (var i = 0, l = acts.length; i < l; i++) {
			var type = acts[i].charAt(0);
			var data = acts[i].substr(1);
			//console.log("type=" + type);

			if (type == "1") {  // style
				var thinkness = data.charCodeAt(0) - 1;
				var lineColor = this.decodeColorRGB(data.charAt(1));
				var fillColor = this.decodeColorRGB(data.charAt(2));
				//console.log("style: thinkness", thinkness, "line", lineColor, "fill", fillColor);
				//ds.setStrokeStyle(thinkness, "round", "round").beginStroke(lineColor);
				this.instructionsList.push([
					this.PType.STYLE, thinkness, lineColor, fillColor
				]);
			} else if (type == "2") {  // line
				this.instructionsList.push([
					this.PType.LINE_START, data.charCodeAt(0) - 100, data.charCodeAt(1) - 100
				]);
				for (var k = 2; k < data.length; k += 2) {
					this.instructionsList.push([
						this.PType.LINE_PART, data.charCodeAt(k) - 100, data.charCodeAt(k + 1) - 100
					]);
				}
				this.instructionsList.push([this.PType.LINE_END]);
			} else if (type == "3") {  // arc
				var curves = [
					this.PType.CURVES, data.charCodeAt(0) - 100, data.charCodeAt(1) - 100
				];
				for (var k = 2; k < data.length; k += 4) {
					curves.push(
						data.charCodeAt(k) - 100,      // x
						data.charCodeAt(k + 1) - 100,  // y
						data.charCodeAt(k + 2) - 100,  // cx
						data.charCodeAt(k + 3) - 100   // cy
					);
				}
				this.instructionsList.push(curves);
			} else if (type == "4") {  // text
				var t = data.split(String.fromCharCode(2));
				//console.log("text", t[1]);
				this.instructionsList.push([
					this.PType.TEXT,
					t[0].charCodeAt(0) - 100,      // x
					t[0].charCodeAt(1) - 100 + 4,  // y
					t[0].charCodeAt(2) - 100,      // width
					t[0].charCodeAt(3) - 100,      // height
					t[0].charCodeAt(4) - 100,      // size
					t[1]                           // text
				]);
			}

		}

		console.log("instructionsList", this.instructionsList.length);

	};

	window.ImageModel = createjs.promote(ImageModel, "EventDispatcher");
	
}());