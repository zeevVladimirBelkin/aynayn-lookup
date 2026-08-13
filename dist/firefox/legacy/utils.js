/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Zeev Belkin ( https://zeevbelk.in ).<br>
© 2009, 2010, 2011, 2026 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under the terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup Source-Available License v3.0. See LICENSE.
 **/
if (!String.fromCodePoint) {
	(function() {
		var defineProperty = (function() {
			// IE 8 only supports `Object.defineProperty` on DOM elements
			try {
				var object = {};
				var $defineProperty = Object.defineProperty;
				var result = $defineProperty(object, object, object) && $defineProperty;
			} catch(error) {}
			return result;
		}());
		var stringFromCharCode = String.fromCharCode;
		var floor = Math.floor;
		var fromCodePoint = function() {
			var MAX_SIZE = 0x4000;
			var codeUnits = [];
			var highSurrogate;
			var lowSurrogate;
			var index = -1;
			var length = arguments.length;
			if (!length) {
				return '';
			}
			var result = '';
			while (++index < length) {
				var codePoint = Number(arguments[index]);
				if (
					!isFinite(codePoint) || // `NaN`, `+Infinity`, or `-Infinity`
					codePoint < 0 || // not a valid Unicode code point
					codePoint > 0x10FFFF || // not a valid Unicode code point
					floor(codePoint) != codePoint // not an integer
				) {
					throw RangeError('Invalid code point: ' + codePoint);
				}
				if (codePoint <= 0xFFFF) { // BMP code point
					codeUnits.push(codePoint);
				} else { // Astral code point; split in surrogate halves
					// http://mathiasbynens.be/notes/javascript-encoding#surrogate-formulae
					codePoint -= 0x10000;
					highSurrogate = (codePoint >> 10) + 0xD800;
					lowSurrogate = (codePoint % 0x400) + 0xDC00;
					codeUnits.push(highSurrogate, lowSurrogate);
				}
				if (index + 1 == length || codeUnits.length > MAX_SIZE) {
					result += stringFromCharCode.apply(null, codeUnits);
					codeUnits.length = 0;
				}
			}
			return result;
		};
		if (defineProperty) {
			defineProperty(String, 'fromCodePoint', {
				'value': fromCodePoint,
				'configurable': true,
				'writable': true
			});
		} else {
			String.fromCodePoint = fromCodePoint;
		}
	}());
}
if (!globalThis.com) globalThis.com={};
if (!globalThis.com.zeevbelkin) globalThis.com.zeevbelkin={};
/*if (!globalThis.com.zeevbelkin.utils)*/ globalThis.com.zeevbelkin.utils={
    defobject:function(objname,ns,init) {
        if (!ns) ns=globalThis;
        var obj=ns[objname];
        if (!obj) {
            var i=objname.indexOf('.');
            if (i<0) {
              if (!init) init={};
              return ns[objname]=init;
            }
            var nsn=objname.substr(0,i),ns1=ns[nsn];
            if (!ns1) ns1=ns[nsn]={};
            return this.defobject(objname.substr(i+1),ns1);
        }
        return obj;
    },
    findobject:function(objname,ns) {
        if (!ns) ns=globalThis;
        var obj=ns[objname];
        if (!obj) {
            var i=objname.indexOf('.');
            if (i<0) return false;
            var nsn=objname.substr(0,i),ns1=ns[nsn];
            if (!ns1) return false;
            return this.findobject(objname.substr(i+1),ns1);
        }
        return obj;
    },
    extend:function(obj,extension,ns) {
        obj=((typeof obj)=='string')?this.defobject(obj,ns):obj;
        if (extension) for (var i in extension) obj[i]=extension[i];
        return obj;
    },
    inheritFromInstance:function(prototypeUpdate,baseClass) {
       var c=function() {
          if (baseClass) baseClass.apply(this,arguments);
          if (prototypeUpdate.init) prototypeUpdate.init.apply(this,arguments);
       }
       if (baseClass) c.prototype=new baseClass();
       for (var i in prototypeUpdate) c.prototype[i]=prototypeUpdate[i];
       return c;
    },
    defclass:function(classname,baseClass,prototypeUpdate) {
        var classobject=function() {
            if (baseClass) baseClass.apply(this,arguments);
            if (prototypeUpdate.init) prototypeUpdate.init.apply(this,arguments);
        };
        var v;

        if (baseClass) {
            for (var i in baseClass.prototype) classobject.prototype[i]=baseClass.prototype[i];
            //classobject.prototype=baseClass.prototype;
        }
        if (prototypeUpdate) {
            for (v in prototypeUpdate) {
                classobject.prototype[v]=prototypeUpdate[v];
            }
        }
        if (classname) {
            classobject.prototype._className=classname;
            var j=classname.lastIndexOf('.');

            if (j<0) { globalThis[classname]=classobject; } else {
              var env=this.defobject(classname.substring(0,j));
              env[classname.substr(j+1)]=classobject;
            }

        }
        return classobject;
    },
    isDefined:function(x) {
      return typeof x!='undefined';
    },
    isObject:function(x) {
        return (typeof x)=='object';
    },
    isValidObject:function(objToTest) {
      if (null == objToTest) return false;
      if ("undefined" == typeof(objToTest)) return false;
      return true;
    },
    isUrlSane:function(s) {
      return s.match(/^http(s)?:\/\/[a-zA-Z]+/)&&!(s.match(/<|>|\"|\'/g)||s.match(/^http(s)?:\/\/localhost/));
    },
    _rx_trim:/(^\s+)|(\s+$)/g,
    trim:function(s) {
      return  s.replace(this._rx_trim,"");
    },
    _rx_dec:/^\d+$/,
    isDecimalString:function(s) {
      return s.match(this._rx_dec);
    }
};

{
  var legacyUtils = com.zeevbelkin.utils;
  legacyUtils.extend(
    "com.zeevbelkin.utils", {
        isArray:function(obj) {
           if (Array.isArray) return Array.isArray(obj);
           return legacyUtils.isObject(obj)&&(obj.constructor == Array);
        },
        isFunction:function(obj) {
          return obj&&(typeof(obj)=='function');
        },
        isHtmlElement:function(obj) {
           return legacyUtils.isObject(obj)&&(obj instanceof HTMLElement);
        },
        containsAnyString:function(s,ss) {
          if (s) if (legacyUtils.isArray(ss)) for (var i=0;i<ss.length;i++) {
            if (s.indexOf(ss[i])>=0) return true;
          } else
            if (s.indexOf(ss)>=0) return true;              
          return false;
        },


        msgs:{
             _subscribers:[],
             subscribe:function(msgname,handler) {
               var a=this._subscribers[msgname];
               if (!a) a=this._subscribers[msgname]=[];
               if (a.indexOf(handler)<0) a.push(handler);
             },
             unsubscribe:function(msgname,handler) {
               var a=this._subscribers[msgname];
               if (a) {
                 var i=a.indexOf(handler);
                 if (i>=0) a.splice(i,1);
               }
             },
             send:function(msgname,args,context,faultHandler) {
               var a=this._subscribers[msgname];
               var rv=null,x;
               if (a) {
                 if (!context) context=null;
                 for (var i=0;i<a.length;i++) try {
                    if (legacyUtils.isArray(a[i])) {
                      var f=a[i][0],obj=a[i][1];
                      if (legacyUtils.isValidObject(obj))
                         rv=f.apply(obj,args)
                    } else {
                       if (legacyUtils.isValidObject(a[i]))
                         rv=a[i].apply(context,args)
                    }
                 } catch(x) {
                   if (faultHandler&&faultHandler(x,a[i])) return rv;
                 }
               }
               return rv;
             }
        },


        html2text:function(html) {
          var s=null;
          if (html) {
            var hl=html.toLowerCase();
            var i0=hl.indexOf("<head>"),i1=hl.indexOf("</head>");
            if ((i0>=0)&&(i1>i0)) {
              hl=html.substring(0,i0)+html.substr(i1);
              html=hl;
            }
            s=html
                  .replace(/<br>/gi,"\n")
                  .replace(/<[^>]+>/g,"");
          }
          return s;
        },
        decodeUnicode:function(str) {
            var r = [], i = 0;
            while(i < str.length) {
                var chr = str.charCodeAt(i++);
                if(chr >= 0xD800 && chr <= 0xDBFF) {
                    // surrogate pair
                    var low = str.charCodeAt(i++);
                    r.push(0x10000 + ((chr - 0xD800) << 10) | (low - 0xDC00));
                } else {
                    // ordinary character
                    r.push(chr);
                }
            }
            return r;
        },
        encodeUnicode:function(chr) {
            if(chr >= 0x10000) {
                // surrogate pair
            	chr&=0xffff;
            	
                var TEN_BITS = 0x3ff;
                function u(codeUnit) {
                    return '&#x'+codeUnit.toString(16).toUpperCase()+';';
                }

                //chr -= 0x10000;
                
                // Shift right to get to most significant 10 bits
                var leadSurrogate = 0xD800 + (chr >> 10);

                // Mask to get least significant 10 bits
                var tailSurrogate = 0xDC00 + (chr & TEN_BITS);

                return u(leadSurrogate) + u(tailSurrogate);
            	
            	
            	
            	//var low=(chr&0x3ff)|0xDC00, high=((chr>>10)&0x5ff)|0xD800;
            	//return String.fromCharCode(high)+String.fromCharCode(low);
            	/*
                var low = str.charCodeAt(i++);
                r.push(0x10000 + ((chr - 0xD800) << 10) | (low - 0xDC00));
                */
            } else {
                // ordinary character
            	return String.fromCharCode(chr);
            }   	
        },
        charcode:function(c) {
            if (c) return ((typeof c)=='string')?legacyUtils.decodeUnicode(c)[0]:c;
            return false;
        },
        valuesOf:function(obj) {
            var res=[];
            for (var i in obj) res.push(obj[i]);
            return res;
        },
        HashSet:function(a) { // set class constuctor
            var x;
            this.or=function() {
               var r={},key;
               for (key in this)  r[key]=this[key];
               if (arguments) for (var i=0;i<arguments.length;i++) {
                 var a1=arguments[i];
                 for (key in a1) r[key]=a1[key];
               }
               return r;
            };
            try {
                if (legacyUtils.isArray(a)) {
                    for (var i=0;i<a.length;i++) this[a[i]]=true;
                    return;
                }
                for (var i in a) this[a[i]]=true;
            } catch(x) {
                alert(x);
            }
        },
        lastChar:function(s,n) {
           if (!n) n=0;
           return s?s.charAt(s.length-1-n):''
        },
        woLastChar:function(s,n) {
          if (!n) n=0;
          return s?s.substr(0,s.length-1-n):s; 
        },
        startsWith:function(s,needle) {
          if (s&&needle) return s.indexOf(needle)==0;
          return false;
        },
        endsWith:function(s,needle) {
          if (s&&needle) return (s.lastIndexOf(needle)+needle.length)==s.length;
          return false;
        },/*
        endsWith:function(s,c) {
            return s&&c&&(s.charAt(s.length-1)==c);
        },*/
        isString:function(s) {
            return (typeof s)=='string';
        },
        rx_space:new RegExp("^\s+$"),
        isSpace:function(s) {
            if (legacyUtils.isString(s)) {
                var a=s.match(this.rx_space);
                return a;
            }
            return false;
        },
        hasSpace:function(s) {
            if (legacyUtils.isString(s)) {
                var a=s.match(/\s/);
                return a;
            }
            return false;
        },
        _rx_reduceSpaces:  new RegExp("\\s+",'g'),
        reduceSpaces:function(s) {
          if (!s) return '';
          return legacyUtils.trim(s).replace(this._rx_reduceSpaces," ");
        },
        capitalizeFirst:function(s) {
          if (s&&(s.length>1)) {
            return s.charAt(0).toUpperCase()+s.substr(1);
          }
          return s;
        },
        bind:function(obj,id) {
            if (legacyUtils.isArray(id)) for (var i=0;i<id.length;i++) {
                legacyUtils.bind(obj,id[i]);
            } else {
               var el=window.document.getElementById(id);
               if (el) obj[id]=el;
            } 
        },
        insertStringByLength:function(a,s) {
           for (var i=0;i<a.length;i++) {
              if (s.length>a[i].length) {
                 a.splice(i,0,s);
                 return a;
              }
           }
           a.push(s); return a;
        },
        ArrayPlus:legacyUtils.inheritFromInstance(
          {
               insertStringByLength:function(s) {
                   com.zeevbelkin.utils.insertStringByLength(this,s);
               } 
          },
          Array
        ),
        /*
        ArrayPlus:(
          function() {
             var c=function() {
                this.insertStringByLength=function(s) {
                   com.zeevbelkin.utils.insertStringByLength(this,s);
                }
             };
             c.prototype=[];
             return c;
          }
        )(),*/
        versIsGreater:function(a,b) {
            if (!a) a='';if (!b) b='';
            var aa=a.split('.'),bb=b.split('.');
            for (var i=0;i<Math.min(aa.length,bb.length);i++) {
                var strcmp=!(legacyUtils.isDecimalString(aa[i])&&legacyUtils.isDecimalString(bb[i]));
                var x=parseInt(aa[i]), y=parseInt(bb[i]);
                var xx=strcmp?aa[i]:x,yy=strcmp?bb[i]:y;
                
                if (xx>yy) return true;
                if (xx<yy) return false;
            }
            return aa.length>bb.length;
        },
        urlencode:function(s) {
                 var r='';
                if (s) for (var i=0;i<s.length;i++) {                    
                    var cc=s.charCodeAt(i);
                    r+="%"+cc.toString(16);
                }
                return r;           
        },
        html: {
        	insertHere:function(el) {
                var scripts = document.getElementsByTagName( 'script' );
                var thisScript = scripts[ scripts.length - 1 ];
                thisScript.parentNode.appendChild(el);		
        	},
        	setValOf:function(el, val) {
         	   while (el.firstChild)
         		 el.removeChild(el.firstChild);
         	   el.appendChild(
                  legacyUtils.isHtmlElement(val)
         			    ?val
         			    :el.ownerDocument.createTextNode(val)
         	   );
         	},
        	setTextValOf:function(el, val) {
        	   while (el.firstChild)
        		 el.removeChild(el.firstChild);
        	   el.appendChild(el.ownerDocument.createTextNode(val));
        	},
        	createElement:function(args, doc) {
        	   if (!doc) doc=window.document;
             if (legacyUtils.isString(args)) {
        		   //args={tag:args};
        		   return  doc.createTextNode(args);
        	   }
        	   var el=doc.createElementNS("http://www.w3.org/1999/xhtml",args.tag);
        	   if (args.style) el.setAttribute("style", args.style);
        	   if (args._attr) for (var name in args._attr) el.setAttribute(name, args._attr[name]);
        	   if (args.add) {
              if (legacyUtils.isArray(args.add)) {
        			  for (var i=0;i<args.add.length;i++) 
                el.appendChild(legacyUtils.isHtmlElement(args.add[i])?args.add[i]:legacyUtils.html.createElement(args.add[i]));
        		  } else
               el.appendChild(legacyUtils.isHtmlElement(args.add)?args.add:legacyUtils.html.createElement(args.add));
        	   }
        	   return el;
        	},
            isTextInputNode: function (aNode) {
                var x;
                try {
                    return ((aNode instanceof HTMLInputElement && ((aNode.type == "text") || (aNode.type == "search")))
                        || aNode instanceof HTMLTextAreaElement);
                } catch (x) {
                    return false;
                }
            },
            textSelectedInNode: function (aNode) {
                var x;
                try {
                    return (aNode.selectionStart < aNode.selectionEnd)
                } catch (x) {
                    return false;
                }
            },
            getPopupWindow:function() {
            	var p=document.popupNode;
            	if (p) {
            		var od=p.ownerDocument;
            		if (od) return od.defaultView;
            	}
            	return undefined;
            },
            getPopupLocation:function() {
                var dv=legacyUtils.html.getPopupWindow();
            	return dv?dv.location:undefined;
            },
            getSelectedTextByElement:function(element) {
               if (!element) element=document.popupNode;
               var doc=element.ownerDocument, win=doc.defaultView;
               var selectedText = '';
               
                // get text selection from input node
               if (this.isTextInputNode(element) && this.textSelectedInNode(element)) {
                    var startPos = element.selectionStart;
                    var endPos = element.selectionEnd;
                    selectedText = element.value.substring(startPos, endPos);
               } else {
                   selectedText = win.getSelection().toString();
                   if (selectedText) {
                        selectedText = selectedText.replace(/^\s+/, "")
                        .replace(/\s+$/, "")
                        //.replace(/\s+/g, " ")
                        ;
                   }
                }
                return selectedText;
            },
            findElementFor:function(attr,val,scope) {
               if (!scope) scope=document;
               var a=scope.getElementsByTagName('*');
               for (var i=0;i<a.length;i++) {
                 var el=a[i];
                 if (el.getAttribute(attr)==val) return el;
               }
            },
            encode:function(s,dontEncodeSpaces) {
                var r='';
                if (s) for (var i=0;i<s.length;i++) {                    
                    var cc=s.charCodeAt(i);
                    if (dontEncodeSpaces&&(cc==0x20)) {
                      r+=' ';continue;
                    }
                    r+="&#"+cc+";";
                }
                return r;
            },
            evaluateXPathDoc(doc, aExpr) {
                return legacyUtils.html.evaluateXPath(doc.documentElement, aExpr);
            },
            evaluateXPath:function(aNode, aExpr) {
            	  var xpe = new XPathEvaluator();
            	  var nsResolver = xpe.createNSResolver(aNode.ownerDocument == null ?
            	    aNode.documentElement : aNode.ownerDocument.documentElement);
            	  var result = xpe.evaluate(aExpr, aNode, nsResolver, 0, null);
            	  var found = [];
            	  var res;
            	  while (res = result.iterateNext())
            	    found.push(res);
            	  return found;
            }
        },
//{not_for_idiots
        loadResource:function(path) {
          var x;
          try {
              var myXMLHTTPRequest = new XMLHttpRequest();
              myXMLHTTPRequest.open("GET", path, false);
              myXMLHTTPRequest.send(null);
              return myXMLHTTPRequest.responseText;
          } catch(x) {
              return null;
          }
        },
//}not_for_idiots
        tryNtimes:function(n,interval,doIt,giveUp,_time) {
          if (!_time) _time=0;
          var x;
          try {
            doIt();
          } catch (x) {
            if (_time>=n) {
              if (giveUp) giveUp(x);
            } else setTimeout(
              function() {
                legacyUtils.tryNtimes(n,interval,doIt,giveUp,_time+1)
              },
              interval
            );
          }
        },
        dupArray:function(a) {
          return a.filter(function(){return true});
        },
        reverseString:function(s) {
          var r='';
          for (var i=s.length-1;i>=0;i--) r+=s[i];
          return r;
        },
        sheepsAndGoats:function(
          text,
          handleSheep,
          handleGoat,
          isASheep,
          shouldSkip
        ) {
          if (!handleSheep) handleSheep=function() {};
          if (!handleGoat)  handleGoat=function() {};
          if (!shouldSkip) shouldSkip=function() {return false;};
          var chunk='', sheep=false, utx=legacyUtils.decodeUnicode(text);
          for (var i=0; i<utx.length; i++) {     
            var cc=utx[i], c=String.fromCodePoint(cc);
            if (sheep&&shouldSkip(c,cc)) continue;
            if (isASheep(c,cc)) {
              if (!sheep) {
                if (chunk) handleGoat(chunk);
                sheep=true;chunk=''
              }
            } else {
              if (sheep) {
                if (chunk) handleSheep(chunk);
                sheep=false;chunk=''
              }
            }
            chunk+=c;
          }
          if (chunk) (sheep?handleSheep:handleGoat)(chunk);
        },
        getElementXY:function(el) {
            var x=0,y=0,w=el.offsetWidth,h=el.offsetHeight,body=el.ownerDocument.body;
            while (el != body) {
                x+=el.offsetLeft;
                y+=el.offsetTop;
                el=el.offsetParent;
            }
           return {x:x,y:y,w:w,h:h};
        },
        getTime:function() {
          return new Date().getTime();
        },
        Sequence:legacyUtils.defclass(
          null,null, {
            counter:0,
            get:function() {
              return this.counter;
            },
            getNext:function() {
              return ++this.counter;
            }
          }
        ),
        ActionInvoker:legacyUtils.defclass(
          null,null, {
             handler:null,
             killTimer:function() {
               clearInterval(this.intervalID);this.intervalID=null;  
             },
             init:function(handler) {
               this.handler=handler;
             },
             invokeHandler:function() {
               this.handler();
             },
             invokeAfter:function(ms) {
               var _this=this;
               this.t=legacyUtils.getTime()+ms;
               if (!this.intervalID) {
                   this.intervalID = setInterval(
                     function() {
                        if (_this.t<legacyUtils.getTime()) {
                          _this.killTimer();
                          _this.invokeHandler();
                        }
                     },
                     10
                   );
               }
             }
          }
        )
      }
    );
}
