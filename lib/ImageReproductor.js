(function() {
	"use strict";
	function ImageReproductor(stage) {
		this.Container_constructor();

		this._stage = stage

		this.bgShape = this._stage.addChild(new createjs.Shape());
		this.drawShape = this._stage.addChild(new createjs.Shape());
		this.bufferShape = this._stage.addChild(new createjs.Shape());

		this.viewPortSize = {w: 684, h: 410};

		this.drawShape.cache(0, 0, this.viewPortSize.w, this.viewPortSize.h);

		this.particlesBuffer = {
			count: 0,
			figCount: 0,
			limit: 100000000,
			ignoreFlush: false
		};

		this.progressBar = null;

		this.instructionIndex = null;
		this.instructionStyle = null;
		this.figureContainer = null;
		this.figureCoords = null;

		this.AState = {
			IDLE:  "IDLE",
			PLAY:  "PLAY"
		};
		this.animState = this.AState.IDLE;

		this.im = null;  // ImageModel instance
		this.pp = null;  // playPauseBtn
	}

	var p = createjs.extend(ImageReproductor, createjs.Container);

	p.setPlayPauseBtn = function(playPauseBtn) {
		this.pp = playPauseBtn;
		this.pp.on("stateChanged", this.handlePlayPause.bind(this));
	};

	p.handlePlayPause = function(event) {
		console.log("handlePlayPause", this.pp.state);

		if (this.pp.state == "paused") {
			this.animState = this.AState.IDLE;
		}

		if (this.pp.state == "playing") {

			if (this.instructionIndex >= this.im.instructionsList.length) {
				console.log(" << rewind to start");

				this.removeFigureContainer();

				this.drawShape.graphics.clear();
				this.drawShape.updateCache();

				this.bufferShape.graphics.clear();
				this.particlesBuffer.count = 0;

				this.instructionIndex = 0;

			}

			this.animState = this.AState.PLAY;

		}

	};

	p.startReproduce = function(imageModel) {
		//console.log("startReproduce", imageModel);
		console.log("startReproduce");

		this.im = imageModel;

		this.bgShape.graphics
			.beginFill(this.im.bgColor)
			.drawRect(0, 0, this.viewPortSize.w, this.viewPortSize.h)
			.endFill();

		this.instructionIndex = 0;
		this.animState = this.AState.PLAY;

		createjs.Ticker.on("tick", this.handleTick, this);
	};

	p.handleTick = function(event) {
		//console.log("handleTick", this.animState, AnimState);
		if (this.animState != this.AState.PLAY) return;
		this.processFrame();
	};

	p.handleFrame = function (cb) {
		this._handleFrame = cb
	}

	p.processFrame = function() {
		if (this._handleFrame) {
			this._handleFrame(this.instructionIndex, this.im.instructionsList.length)
		}

		if (this.instructionIndex >= this.im.instructionsList.length) {
			console.log("no more instructions");
			this.animState = this.AState.IDLE;
			console.log('End!')
			//this.growParticlesBuffer(this.particlesBuffer.limit + 1);
			return;
		}

		var p = this.im.instructionsList[this.instructionIndex];

		var fillColor;
		var goNextFrame = false;
		var ds = this.bufferShape.graphics;

		if (p[0] == this.im.PType.STYLE) {

			//console.log("STYLE", p);

			ds.setStrokeStyle(p[1], "round", "round").beginStroke(p[2]);
			this.instructionStyle = p;
			goNextFrame = true;

		} else if (p[0] == this.im.PType.LINE_START) {

			//console.log("LINE_START", p);

			fillColor = this.instructionStyle[3];
			if (fillColor != null) {
				this.figureContainer = this._stage.addChild(new createjs.Shape());
				this.figureCoords = [[p[1], p[2]]];
				this.figureContainer.graphics
					.setStrokeStyle(this.instructionStyle[1], "round", "round")
					.beginStroke(this.instructionStyle[2])
					.moveTo(p[1], p[2]);
			}
			ds.moveTo(p[1], p[2]);
			this.particlesBuffer.figCount = 0;
			goNextFrame = true;

		} else if (p[0] == this.im.PType.LINE_PART) {

			//console.log("LINE_PART", p);

			if (this.figureContainer != null) {
				this.figureCoords.push([p[1], p[2]]);
				this.figureContainer.graphics.lineTo(p[1], p[2]);
			} else {
				ds.lineTo(p[1], p[2]);
			}

			this.particlesBuffer.figCount++;

		} else if (p[0] == this.im.PType.LINE_END) {

			//console.log("LINE_END", p, this.particlesBuffer.figCount);

			if (this.figureContainer != null) {
				this.removeFigureContainer();
				ds
					.beginFill(this.instructionStyle[3])
					.setStrokeStyle(this.instructionStyle[1], "round", "round")
					.beginStroke(this.instructionStyle[2])
					.moveTo(this.figureCoords[0][0], this.figureCoords[0][1]);
				for (var i = 1, l = this.figureCoords.length; i < l; i++) {
					ds.lineTo(this.figureCoords[i][0], this.figureCoords[i][1]);
				}
				ds
					.lineTo(this.figureCoords[0][0], this.figureCoords[0][1])
					.endFill();
			} else {
				goNextFrame = true;
			}

			this.growParticlesBuffer(this.particlesBuffer.figCount);
			this.particlesBuffer.figCount = 0;

		} else if (p[0] == this.im.PType.CURVES) {

			//console.log("CURVES", p);

			fillColor = this.instructionStyle[3];
			if (fillColor != null) {
				ds.beginFill(fillColor);
			}
			ds.moveTo(p[1], p[2]);
			for (var k = 3, l = p.length; k < l; k += 4) {
				ds.curveTo(p[k], p[k+1], p[k+2], p[k+3]);
			}
			if (fillColor != null) {
				ds.lineTo(p[1], p[2]).endFill();
			}
			this.growParticlesBuffer((p.length - 3) / 4);

		} else if (p[0] == this.im.PType.TEXT) {

			//console.log("TEXT", p);

			var text = new createjs.Text(p[6], p[5] + "px Arial", this.instructionStyle[2]);
			text.x = p[1];
			text.y = p[2];
			text.width = p[3];
			text.height = p[4];
			text.cache(0, 0, text.width, text.height);
			//console.log(text.cacheCanvas);

			fillColor = this.instructionStyle[3];
			if (fillColor != null) {
				ds.beginFill(fillColor)
				  .endStroke()
				  .drawRect(text.x - 2, text.y - 5, text.width, text.height)
				  .endFill();
			}
			
			ds.beginBitmapFill(text.cacheCanvas, "repeat", new createjs.Matrix2D(1, 0, 0, 1, text.x, text.y))
			  .endStroke()
			  .drawRect(text.x, text.y, text.width, text.height)
			  .endFill();

			this.growParticlesBuffer(300);  // weight of text field is 300 (approx.)

		}

		this.instructionIndex++;

		if (goNextFrame) {
			this.processFrame();
		}

	};

	p.growParticlesBuffer = function(delta) {
		//console.log("growParticlesBuffer", delta);

		this.particlesBuffer.count += delta;

		if (this.particlesBuffer.ignoreFlush || this.particlesBuffer.count < this.particlesBuffer.limit) {
			return;
		}
		
		console.log("flush particles buffer: filling", Math.floor(this.particlesBuffer.count/this.particlesBuffer.limit*100) + "%", "instructionIndex", this.instructionIndex);

		this.bufferShape.cache(0, 0, this.viewPortSize.w, this.viewPortSize.h, 3);

		this.drawShape.graphics
			.beginBitmapFill(this.bufferShape.cacheCanvas, "repeat")
	  		.drawRect(0, 0, this.viewPortSize.w, this.viewPortSize.h)
	  		.endFill();
	  	this.drawShape.updateCache();

	  	this.bufferShape.uncache();

	  	// restore current style
	  	this.bufferShape.graphics
	  		.clear()
	  		.setStrokeStyle(this.instructionStyle[1], "round", "round")
	  		.beginStroke(this.instructionStyle[2]);
	  	
	  	this.particlesBuffer.count = 0;

	};

	p.removeFigureContainer = function() {
		if (this.figureContainer != null) {
			this._stage.removeChild(this.figureContainer);
			this.figureContainer.graphics.clear();
			this.figureContainer = null;
		}
	};

	p.animPause = function() {
		console.log("animPause");

		this.animState = this.AState.IDLE;

	};

	p.animResume = function() {
		console.log("animResume");

		if (this.pp.state == "playing") {
			this.animState = this.AState.PLAY;
		} else {
			this.growParticlesBuffer(0);
		}

	};

	p.animSetProgress = function(progress) {
		console.log("animSetProgress", progress);

		if (this.im.instructionsList == null) return;

		var newInstructionIndex = Math.ceil(this.im.instructionsList.length * progress);

		console.log("newInstructionIndex", newInstructionIndex);

		if (newInstructionIndex < this.instructionIndex) {
			// clear and redraw to newInstructionIndex
			console.log(" <- backward: clear and redraw to newInstructionIndex");

			this.removeFigureContainer();

			this.drawShape.graphics.clear();
			this.drawShape.updateCache();

			this.bufferShape.graphics.clear();
			this.particlesBuffer.count = 0;

			this.instructionIndex = 0;

		}  // else draw forward

		var t0 = (new Date).getTime();
		this.seekTo(newInstructionIndex);
		var t1 = (new Date).getTime();
		console.log("seek time", (t1 - t0) / 1000, "sec");

	};

	p.seekTo = function(targetIndex) {
		console.log("seekTo", this.instructionIndex, "=>", targetIndex, "of", this.im.instructionsList.length);

		this.particlesBuffer.ignoreFlush = true;
		while (this.instructionIndex < targetIndex) {
			// draw forward
			//console.log(" >> draw forward (regular frame)");
			this.processFrame();
		}
		this.particlesBuffer.ignoreFlush = false;

		var l = this.im.instructionsList.length;
		while (this.instructionIndex < l && this.figureContainer != null) {
			//console.log(" >> draw forward (figureContainer)"); //, this.im.instructionsList[this.instructionIndex][0], this.im.PType.LINE_END);
			this.processFrame();
		}
		
	}

	window.ImageReproductor = createjs.promote(ImageReproductor, "Container");
}());