/*
 &#x5E2;\&#x639; (Ayn\Ayn) Lookup -- a tools for transliteration of Arabic/Syriac text <br>to Hebrew writing system
and a convenience interface to on-line translation services/search engines.
<p>
Developed by Ze'ev (Zeev, Vladimir) Belkin ( http://zeevbelkin.com ).<br>
© 2009, 2010, 2011 Ze'ev (Zeev, Vladimir) Belkin. All rights reserved.

 This file is a part of  &#x5E2;\&#x639; (Ayn\Ayn) Lookup and should  be used
 under terms of the &#x5E2;\&#x639; (Ayn\Ayn) Lookup license only.
 **/
if (!window.com) window.com={};
if (!window.com.zeevbelkin) window.com.zeevbelkin={};
/*if (!window.com.zeevbelkin.utils)*/ window.com.zeevbelkin.utils={
    defobject:function(objname,ns,init) {
        if (!ns) ns=window;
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
        if (!ns) ns=window;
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

            if (j<0) { window[classname]=classobject; } else {
              var env=this.defobject(classname.substring(0,j));
              env[classname.substr(j+1)]=classobject;
            }

        }
        return classobject;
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

with (com.zeevbelkin.utils) {
  extend(
    "com.zeevbelkin.utils", {
        isArray:function(obj) {
           return isObject(obj)&&(obj.constructor == Array);
        },
        containsAnyString:function(s,ss) {
          if (s) if (isArray(ss)) for (var i=0;i<ss.length;i++) {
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
                    if (isArray(a[i])) {
                      var f=a[i][0],obj=a[i][1];
                      if (isValidObject(obj))
                         rv=f.apply(obj,args)
                    } else {
                       if (isValidObject(a[i]))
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
        charcode:function(c) {
            if (c) return ((typeof c)=='string')?c.charCodeAt(0):c;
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
                if (isArray(a)) {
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
            if (isString(s)) {
                var a=s.match(this.rx_space);
                return a;
            }
            return false;
        },
        hasSpace:function(s) {
            if (isString(s)) {
                var a=s.match(/\s/);
                return a;
            }
            return false;
        },
        _rx_reduceSpaces:  new RegExp("\\s+",'g'),
        reduceSpaces:function(s) {
          if (!s) return '';
          return trim(s).replace(this._rx_reduceSpaces," ");
        },
        capitalizeFirst:function(s) {
          if (s&&(s.length>1)) {
            return s.charAt(0).toUpperCase()+s.substr(1);
          }
          return s;
        },
        bind:function(obj,id) {
            if (isArray(id)) for (var i=0;i<id.length;i++) {
                bind(obj,id[i]);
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
        ArrayPlus:inheritFromInstance(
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
                var strcmp=!(isDecimalString(aa[i])&&isDecimalString(bb[i]));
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
                tryNtimes(n,interval,doIt,giveUp,_time+1)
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
          var chunk='',sheep=false;
          for (var i=0;i<text.length;i++) {     
            var c=text.charAt(i);
            if (sheep&&shouldSkip(c)) continue;
            if (isASheep(c)) {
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
        Sequence:defclass(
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
        ActionInvoker:defclass(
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
               this.t=getTime()+ms;
               if (!this.intervalID) {
                   this.intervalID = setInterval(
                     function() {
                        if (_this.t<getTime()) {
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