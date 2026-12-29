/* OasisTableTools 0.1.0 BETA. Derived from base-validada.jsx. ES3. */
(function () {
var OTT={version:"4"};
OTT.info=function(){try{if(!app.documents.length)return 'ERROR|Abre un documento en CMYK.';var d=app.activeDocument,a=d.artboards[d.artboards.getActiveArtboardIndex()].artboardRect;return 'OK|'+((a[2]-a[0])*25.4/72).toFixed(2)+'|'+((a[1]-a[3])*25.4/72).toFixed(2)+'|'+(d.documentColorSpace===DocumentColorSpace.CMYK?'CMYK':'RGB');}catch(e){return 'ERROR|'+e.message;}};
OTT.generate=function(data,opt){var layer=null,measure=null,doc=null,oldLayer=null,oldCS=app.coordinateSystem;try{
if(!app.documents.length)throw Error('Abre un documento CMYK primero.');doc=app.activeDocument;if(doc.documentColorSpace!==DocumentColorSpace.CMYK)throw Error('El documento debe estar en CMYK. No se cambiará su modo de color.');oldLayer=doc.activeLayer;app.coordinateSystem=CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
var a=doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect,X=a[0],Y=a[1],W=a[2]-X,H=Y-a[3],margin=1,width=W-2,gap=4;if(W<30||H<25)throw Error('Mesa demasiado pequeña.');
function ink(c,m,y,k){var v=new CMYKColor();v.cyan=c;v.magenta=m;v.yellow=y;v.black=k;return v;}
var blue=opt.style==='gray'?ink(0,0,0,80):ink(100,0,0,0),pale=opt.style==='gray'?ink(0,0,0,12):ink(20,0,0,0),black=ink(0,0,0,100),white=ink(0,0,0,0);
function font(names){for(var i=0;i<names.length;i++){try{return app.textFonts.getByName(names[i]);}catch(e){}}throw Error('No se encontró una fuente compatible. Instala StagSans o Arial.');}
var bold=font(['StagSans-Bold','Arial-BoldMT','MyriadPro-Bold']),medium=font(['StagSans-Medium','ArialMT','MyriadPro-Regular']);
function rect(g,x,y,w,h,fill,stroke){var p=g.pathItems.rectangle(Y-y,X+x,w,h);p.filled=!!fill;if(fill)p.fillColor=fill;p.stroked=!!stroke;if(stroke){p.strokeColor=stroke;p.strokeWidth=.35;}return p;}
function line(g,x,y,x2,y2){var p=g.pathItems.add();p.setEntirePath([[X+x,Y-y],[X+x2,Y-y2]]);p.filled=false;p.stroked=true;p.strokeColor=blue;p.strokeWidth=.35;}
function format(t,s,size,f,color,hs){t.contents=s;var r=t.textRange;r.characterAttributes.textFont=f;r.characterAttributes.size=size;r.characterAttributes.fillColor=color;r.characterAttributes.leading=size*1.08;r.characterAttributes.autoLeading=false;r.characterAttributes.horizontalScale=hs||100;r.paragraphAttributes.justification=Justification.LEFT;}
function bounds(t){var b=t.visibleBounds;return {w:b[2]-b[0],h:b[1]-b[3],b:b};}
measure=doc.layers.add();measure.name='OTT medicion temporal';var mt=measure.textFrames.pointText([X,Y]);var cache={};
function norm(s){return String(s).replace(/\r\n|\n/g,'\r');}
function dim(s,size,f,hs){if(!s)return {w:0,h:0};var key='$'+f.name+'|'+size+'|'+hs+'|'+s;if(cache[key])return cache[key];format(mt,s,size,f,black,hs);var b=bounds(mt),r={w:b.w,h:b.h};cache[key]=r;return r;}
function fit(s,w,size,f,wrap){s=norm(s);if(!s)return {s:'',hs:100,h:0};var available=w-5;if(available<=0)throw Error('Columna demasiado estrecha');var orig=dim(s,size,f,100),hs=100;if(orig.w<=available)return {s:s,hs:100,h:orig.h};if(orig.w*.85<=available){hs=100*available/orig.w;return {s:s,hs:hs,h:dim(s,size,f,hs).h};}if(wrap){var lines=s.split('\r'),out=[];for(var i=0;i<lines.length;i++){var words=lines[i].split(/ +/),cur='';for(var j=0;j<words.length;j++){var word=words[j],tryLine=cur?cur+' '+word:word;if(cur&&dim(tryLine,size,f,85).w>available){out.push(cur);cur=word;}else cur=tryLine;}out.push(cur);}s=out.join('\r');orig=dim(s,size,f,100);}if(orig.w*.85>available+0.1)return null;hs=orig.w>available?Math.max(85,100*available/orig.w):100;return {s:s,hs:hs,h:dim(s,size,f,hs).h};}
function isTotal(t,i){for(var j=0;j<t.totalRows.length;j++)if(t.totalRows[j]===i)return true;return false;}
function numeric(s){return /^\s*(?:USD\s*)?[$€]?\s*[-+]?\d[\d.,´'’ \/:%-]*\s*%?\s*$/i.test(s);}
function columns(t,size){var n=t.headers.length,i,j;var fractions=n===2?[.58,.42]:n===3?[.37,.25,.38]:[.25,.25,.24,.26],mins=[],sum=0,types=[];for(j=0;j<n;j++){var count=0,nn=0,m=0;for(i=0;i<t.rows.length;i++){var s=t.rows[i][j];if(s!==''){nn++;if(numeric(s))count++;}}types[j]=nn>0&&count/nn>=.7;for(i=0;i<t.rows.length;i++){var v=norm(t.rows[i][j]),f=isTotal(t,i)?bold:medium,parts=(types[j]||numeric(v))?v.split('\r'):v.split(/[ \r]+/);for(var k=0;k<parts.length;k++)m=Math.max(m,dim(parts[k],size,f,85).w);}var hp=norm(t.headers[j]).split(/[ \r]+/);for(k=0;k<hp.length;k++)m=Math.max(m,dim(hp[k],Math.max(6.5,size-.8),bold,85).w);mins[j]=Math.max(12,m+5.15);sum+=mins[j];}if(sum>width)return null;var cols=[],extra=width-sum,need=[],needTotal=0;for(j=0;j<n;j++){need[j]=Math.max(0,width*fractions[j]-mins[j]);needTotal+=need[j];}for(j=0;j<n;j++)cols[j]=mins[j]+extra*(needTotal?need[j]/needTotal:fractions[j]);return {w:cols,types:types};}
function plan(size){var list=[],total=2;for(var ti=0;ti<data.tables.length;ti++){var t=data.tables[ti],c=columns(t,size);if(!c)return null;var ts=Math.max(size,9-(8.3-size)*.8),hs=Math.max(6.5,size-.8),title=fit(t.title,width,ts,bold,true);if(!title)return null;var p={cols:c.w,types:c.types,title:title,ts:ts,hs:hs,headers:[],rows:[],rh:[],height:0};p.th=t.title?Math.max(ts*1.45,title.h+4):0;p.hh=hs*1.55;for(var j=0;j<c.w.length;j++){var f=fit(t.headers[j],c.w[j],hs,bold,true);if(!f)return null;p.headers.push(f);p.hh=Math.max(p.hh,f.h+4);}p.height=p.th+p.hh;for(var i=0;i<t.rows.length;i++){var rr=[],rh=size*1.46,tot=isTotal(t,i);for(j=0;j<c.w.length;j++){f=fit(t.rows[i][j],c.w[j],size,tot?bold:medium,!c.types[j]&&!numeric(t.rows[i][j]));if(!f)return null;rr.push(f);rh=Math.max(rh,f.h+3);}p.rows.push(rr);p.rh.push(rh);p.height+=rh;}list.push(p);total+=p.height+(ti?gap:0);}return {tables:list,height:total,size:size};}
var pref=Number(opt.font),min=Number(opt.minfont);if(!(pref>=5&&pref<=14&&min>=5&&min<=pref))throw Error('Cuerpos tipográficos inválidos.');var chosen=null,sz;for(sz=pref;sz>=min-0.001;sz-=.25){var candidate=plan(Math.max(min,sz));if(candidate&&candidate.height<=H){chosen=candidate;break;}}if(!chosen){candidate=plan(min);if(candidate&&candidate.height<=H)chosen=candidate;}if(!chosen)throw Error('Los datos no caben con el cuerpo mínimo y una compresión máxima del 15%. Amplía la mesa, reduce filas o ajusta el mínimo.');
measure.remove();measure=null;layer=doc.layers.add();layer.name='Oasis - Cuadros editoriales - '+new Date().getTime();var stretch=0,rowsCount=0;for(var ti=0;ti<chosen.tables.length;ti++)rowsCount+=chosen.tables[ti].rows.length;if(opt.fit==='fill')stretch=(H-chosen.height)/rowsCount;var y=margin;if(opt.fit==='balanced')y+=(H-chosen.height)/2;
function text(g,f,x,y,w,h,size,font,color,align){if(!f.s)return;var t=g.textFrames.pointText([X+x,Y-y]);format(t,f.s,size,font,color,f.hs);var b=bounds(t),tw=b.w,th=b.h;if(tw>w-4.8||th>h-1)throw Error('Desbordamiento tipográfico detectado: '+f.s.substring(0,40));var left=x+2.5;if(align==='right')left=x+w-2.5-tw;else if(align==='center')left=x+(w-tw)/2;t.translate(X+left-b.b[0],Y-y-(h-th)/2-b.b[1]);}
for(ti=0;ti<chosen.tables.length;ti++){var p=chosen.tables[ti],t=data.tables[ti],g=layer.groupItems.add();g.name=t.title||'Tabla '+(ti+1);var bg=g.groupItems.add();bg.name='Fondos';var grid=g.groupItems.add();grid.name='Lineas';var txt=g.groupItems.add();txt.name='Textos editables';if(p.th){rect(bg,margin,y,width,p.th,blue,null);text(txt,p.title,margin,y,width,p.th,p.ts,bold,white,'left');y+=p.th;}var top=y;rect(bg,margin,y,width,p.hh,blue,null);var xx=margin;for(var j=0;j<p.cols.length;j++){text(txt,p.headers[j],xx,y,p.cols[j],p.hh,p.hs,bold,white,j===0?'left':'center');xx+=p.cols[j];}y+=p.hh;var bodyTop=y;for(var i=0;i<p.rows.length;i++){var rh=p.rh[i]+stretch,tot=isTotal(t,i);rect(bg,margin,y,width,rh,tot?blue:(i%2?pale:white),null);xx=margin;for(j=0;j<p.cols.length;j++){text(txt,p.rows[i][j],xx,y,p.cols[j],rh,chosen.size,tot?bold:medium,tot?white:black,p.types[j]?'right':'left');xx+=p.cols[j];}y+=rh;}xx=margin;for(j=1;j<p.cols.length;j++){xx+=p.cols[j-1];line(grid,xx,bodyTop,xx,y);}rect(grid,margin,top,width,y-top,null,blue);y+=gap;}
app.redraw();return 'OK|'+data.tables.length+' cuadros generados. Cuerpo: '+chosen.size.toFixed(2)+' pt. Fuentes: '+bold.name+' / '+medium.name+'. Revisa visualmente antes de guardar.';
}catch(e){if(measure)try{measure.remove();}catch(ignore){}if(layer)try{layer.remove();}catch(ignore2){}return 'ERROR|'+e.message+(e.line?' (línea '+e.line+')':'');}finally{try{app.coordinateSystem=oldCS;if(doc&&oldLayer)doc.activeLayer=oldLayer;}catch(ignore3){}}};

OTT.chooseJson = function () {
    var file = new File(Folder.myDocuments.fsName + '/cuadros.json');
    var chosen = file.saveDlg('Guardar JSON de cuadros', 'JSON:*.json');
    if (!chosen) return 'OK|';
    if (/\.json$/i.test(chosen.name)) return 'OK|' + chosen.fsName;
    var json = new File(chosen.fsName + '.json');
    if (json.exists && !confirm('¿Reemplazar ' + json.name + '?')) return 'OK|';
    return 'OK|' + json.fsName;
};

OTT.preview = function (data, options) {
    if (!app.documents.length) return 'ERROR|Abre un documento CMYK primero.';
    var source = app.activeDocument;
    var info = OTT.info();
    if (source.documentColorSpace !== DocumentColorSpace.CMYK) return 'ERROR|El documento debe estar en CMYK.';
    var artboard = source.artboards[source.artboards.getActiveArtboardIndex()].artboardRect;
    var width = artboard[2] - artboard[0];
    var height = artboard[1] - artboard[3];
    var scratch = null;
    var image = null;
    try {
        scratch = app.documents.add(DocumentColorSpace.CMYK, width, height);
        var result = OTT.generate(data, options);
        if (result.indexOf('OK|') !== 0) return result;
        var name = 'oasis-preview-' + new Date().getTime() + '-' + Math.floor(Math.random() * 1000000);
        var target = Folder.temp.fsName + '/' + name;
        image = new File(target + '.png');
        var exportOptions = new ExportOptionsPNG24();
        var scale = Math.min(300, 102400 / Math.max(width, height));
        exportOptions.artBoardClipping = true;
        exportOptions.antiAliasing = true;
        exportOptions.transparency = false;
        exportOptions.matte = true;
        exportOptions.horizontalScale = exportOptions.verticalScale = scale;
        scratch.exportFile(new File(target), ExportType.PNG24, exportOptions);
        if (!image.exists) throw Error('El PNG de vista previa no se creó.');
        return info + '|' + image.fsName;
    } catch (error) {
        if (image && image.exists) image.remove();
        return 'ERROR|Vista previa: ' + error.message;
    } finally {
        if (scratch) scratch.close(SaveOptions.DONOTSAVECHANGES);
        source.activate();
    }
};


$.global.OasisTables = OTT;
})();
