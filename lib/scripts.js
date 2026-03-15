 function duplicateCanvas({
    sourceCanvas,
    targetCanvas,
    offsetX = 0
}) {
    const ctx = targetCanvas.getContext("2d");
    ctx.drawImage(sourceCanvas, -offsetX, 0);
}

function getCenter(width, widthShort, px) {
    const smallWidth = widthShort;
    const pxMin = smallWidth / 2;   
    const pxMax = width - smallWidth / 2; 
    const clampedX = Math.min(Math.max(px, pxMin), pxMax);
    const bx = clampedX - smallWidth / 2;
    return bx
}

const sleep = ms => new Promise(res => setTimeout(res, ms))

const Record = canvas => {
    const stream = canvas.captureStream(60)

    const options = { mimeType: 'video/webm; codecs=vp9' }
    let recordedChunks = []

    const mediaRecorder = new MediaRecorder(stream, options)

    mediaRecorder.ondataavailable = function(e) {
        if (e.data.size > 0) {
            recordedChunks.push(e.data)
        }
    }

    mediaRecorder.onstop = function() {
        const blob = new Blob(recordedChunks, { type: 'video/webm' })
        const url = URL.createObjectURL(blob)
        const name = window.location.search.match(/vidName=[^&]+/)[0].replace('vidName=', '')

        const a = document.createElement('a')
        a.style.display = 'none'
        a.href = url
        a.download = name+'.webm'
        document.body.appendChild(a)
        a.click()
        URL.revokeObjectURL(url)

        setTimeout(() => {
            fetch('/exit')
        }, 10000)
    }

    return {
        start: () => mediaRecorder.start(),
        stop: () => mediaRecorder.stop()
    }
}

const loadBin = urlPath => new Promise(res => {
    const dataloader = new DataLoader()
        dataloader.on('loaded', function() {
        var im = new ImageModel()
        im.parseRawData(dataloader.getData())
        im.instructionsList = im.instructionsList.slice(0, 1000)
        res(im)
    })

    dataloader.load(urlPath)
})

class DrawTool {
    constructor(stage, shape, model) {
        this.stage = stage
        this.shape = shape
        this.graphics = shape.graphics
        this.model = model
        this.instructions = []
        this.undoStack = []
        this.drawing = false
        this.color = '#000000'
        this.size = 3
        this.init()
    }

    init() {
        this.stage.on("stagemousedown", e => this.down(e));
        this.stage.on("stagemousemove", e => this.move(e));
        this.stage.on("stagemouseup", () => this.up());

        this.setBackground('#ffffff');  
    }

    setBackground(color) {
        const background = new createjs.Shape();
        background.graphics.beginFill(color).drawRect(0, 0, this.stage.canvas.width, this.stage.canvas.height);
        this.stage.addChildAt(background, 0); 
    }

    clear() {
        this.instructions = []
        this.undoStack = []
        this.graphics.clear()
        this.stage.update()
    }

    down(evt) {
        const pt = this.stage.globalToLocal(evt.stageX, evt.stageY)
        this.drawing = true

        this.currentLine = [
            [this.model.PType.STYLE, this.size, this.color, null],
            [this.model.PType.LINE_START, pt.x, pt.y]
        ]

        this.graphics
            .setStrokeStyle(this.size, "round", "round")
            .beginStroke(this.color)
            .moveTo(pt.x, pt.y)
    }

    move(evt) {
        if (!this.drawing) return
        const pt = this.stage.globalToLocal(evt.stageX, evt.stageY)
        this.currentLine.push([this.model.PType.LINE_PART, pt.x, pt.y])
        this.graphics.lineTo(pt.x, pt.y)
    }

    up() {
        if (!this.drawing) return
        this.drawing = false
        this.currentLine.push([this.model.PType.LINE_END])
        this.instructions.push(...this.currentLine)
        this.undoStack = [] 
    }

    undo() {
        if (this.instructions.length === 0) return

        let lastIndex = this.instructions.length - 1
        while (lastIndex >= 0 && this.instructions[lastIndex][0] !== this.model.PType.LINE_START) {
            lastIndex--
        }
        if (lastIndex < 0) return

        const removed = this.instructions.splice(lastIndex)
        this.undoStack.push(removed)

        this.redraw()
    }

    redo() {
        if (this.undoStack.length === 0) return

        const restored = this.undoStack.pop()
        this.instructions.push(...restored)
        this.redraw()
    }

    redraw() {
        this.graphics.clear()
        let currentColor = this.color
        let currentSize = 3

        for (let instr of this.instructions) {
            switch (instr[0]) {
            case this.model.PType.STYLE:
                currentSize = instr[1]
                currentColor = instr[2]
                this.graphics.setStrokeStyle(currentSize, "round", "round").beginStroke(currentColor)
                break
            case this.model.PType.LINE_START:
                this.graphics.moveTo(instr[1], instr[2])
                break
            case this.model.PType.LINE_PART:
                this.graphics.lineTo(instr[1], instr[2])
                break
            case this.model.PType.LINE_END:
                this.graphics.endStroke()
                break
            }
        }

        this.stage.update()
    }
}